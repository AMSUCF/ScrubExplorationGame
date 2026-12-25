import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { MAP_H, MAP_W, TILE } from '../src/config';
import { isStationTile, tileCenter, zoneAt } from '../src/data/map';
import { flooded, onDeck, POND, pondRows, pondTile, trailTile } from '../src/data/pond';
import { fuelAt, ignite, rake, tileIndex, zoneTileIndices } from '../src/systems/fire';
import { fireWindow, windowCells } from '../src/systems/minigames/fireLine';
import { findPath } from '../src/systems/pathfind';
import { mulberry32 } from '../src/systems/rng';
import { migrate } from '../src/systems/save';
import { entityPos, isAnimal, newGame, tileOccupied } from '../src/systems/state';
import { WEATHER, type WeatherKind } from '../src/systems/weather';
import { daylight } from '../src/three/daylight';
import { elevation, landscapeLighting } from '../src/three/landscape';
import { Shapes } from '../src/three/shapes';
import { pondWater } from '../src/three/water';
import { knees } from '../src/three/wetland';

describe('Cypress Pond', () => {
  it('keeps the collision strips, trail routing and the height of the planks in agreement', () => {
    const rows = pondRows();
    for (let y = 0; y < MAP_H; y++)
      for (let x = 0; x < MAP_W; x++) {
        const blocked = rows.some((r) => r.y === y && x >= r.x && x < r.x + r.width);
        expect(blocked).toBe(flooded(x, y));
        if (onDeck(x + 0.5, y + 0.5)) {
          expect(blocked).toBe(false);
          expect(elevation(x + 0.5, y + 0.5)).toBe(POND.deck);
        }
      }
    const grid = { w: MAP_W, h: MAP_H, blocked: (x: number, y: number) => flooded(x, y) || isStationTile(x, y) };
    const path = findPath(grid, { tx: 28, ty: 35 }, (p) => p.tx === 45 && p.ty === 35, { tx: 45, ty: 35 });
    expect(path).toHaveLength(17);
    expect(path?.every((p) => p.ty === 35)).toBe(true);
  });

  it('keeps cypress knees on the water side of both curbs', () => {
    const s = new Shapes();
    const rng = mulberry32(851);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 12; j++) {
        knees(s, rng, [POND.x, POND.water, POND.crossing + side * 1.1]);
      }
    }
    const geometry = s.geometry();
    const vertices = geometry.attributes.position;
    let count = 0;
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getY(i) >= POND.deck && onDeck(vertices.getX(i), vertices.getZ(i))) count++;
    }
    expect(count).toBe(0);
    geometry.dispose();
  });

  it('keeps the water and crossing free of spawns, planting, fuel and prescribed fire', () => {
    for (const seed of [1, 45, 1851, 84691, 9682]) {
      const state = newGame(seed);
      for (const e of state.entities) {
        const p = entityPos(e);
        expect(trailTile(Math.floor(p.x / TILE), Math.floor(p.y / TILE))).toBe(false);
      }
    }
    const state = newGame(1851);
    for (let y = 30; y <= 38; y++)
      for (let x = 33; x <= 45; x++) {
        if (!pondTile(x, y)) continue;
        expect(tileOccupied(state, x, y)).toBe(true);
        expect(fuelAt(state, x, y)).toBe(0);
        expect(ignite(state, x, y)).toBe(false);
        expect(rake(state, x, y)).toBe(false);
        expect(zoneTileIndices(zoneAt(x, y))).not.toContain(tileIndex(x, y));
      }
  });

  it('shows water and the crossing in the fire response view at the bank', () => {
    const cells = windowCells(newGame(184), fireWindow(45, 34));
    expect(cells.find(c => c.tx === 42 && c.ty === 34)).toMatchObject({ surface: 'pond', fuel: 0 });
    expect(cells.find(c => c.tx === 42 && c.ty === 35)).toMatchObject({ surface: 'boardwalk', fuel: 0 });
    expect(cells.find(c => c.tx === 46 && c.ty === 35)?.surface).toBeUndefined();
  });

  it('recovers older saves with a stranded bot, animal and restored plant', () => {
    const state = newGame(182);
    const old = tileCenter(39, 34);
    Object.assign(state.robot, old);
    const plant = state.entities.find((e) => e.kind === 'nativePlant')!;
    const animal = state.entities.find(isAnimal)!;
    Object.assign(plant, { tx: 39, ty: 34, rescued: true, plantedDay: -3 });
    Object.assign(animal, old);
    state.fires.push({ tx: 40, ty: 33, heat: 4 });
    state.firebreaks.push({ tx: 37, ty: 34, until: 7 });
    const moved = migrate(JSON.parse(JSON.stringify(state)))!;
    const tree = moved.entities.find((e) => e.id === plant.id)!;
    expect(tree).toMatchObject({ rescued: true, plantedDay: -3, species: plant.species });
    for (const e of [tree, moved.entities.find((e) => e.id === animal.id)!]) {
      const { x, y } = entityPos(e);
      expect(trailTile(Math.floor(x / TILE), Math.floor(y / TILE))).toBe(false);
      expect(zoneAt(Math.floor(x / TILE), Math.floor(y / TILE))).toBe(zoneAt(39, 34));
    }
    expect(onDeck(moved.robot.x / TILE, (moved.robot.y + 8) / TILE)).toBe(true);
    expect(moved.fires).toHaveLength(0);
    expect(moved.firebreaks).toHaveLength(0);
    expect(migrate(JSON.parse(JSON.stringify(moved)))).toEqual(moved);
  });
});

describe('Field light and water', () => {
  it('tracks the sun, wind and showers on both reflection budgets', () => {
    const light = landscapeLighting(new T.Scene());
    const weather = newGame(12).weather;
    for (const lite of [false, true]) {
      const { pool, animate } = pondWater(lite);
      const u = (pool.material as T.ShaderMaterial).uniforms;
      for (const kind of Object.keys(WEATHER) as WeatherKind[]) {
        weather.kind = kind;
        for (const charge of [1, 0.5, 0.12, 0]) {
          daylight(light, weather, 'summer', charge, 12, 3, 2.5, 0);
          animate(2.5, 2, weather, WEATHER[kind].rain, light);
          expect(u.sun.value.length()).toBeCloseTo(1);
          expect(u.wind.value.length()).toBeCloseTo(weather.windSpeed);
          expect(u.rain.value).toBe(WEATHER[kind].rain);
          expect(u.available.value).toBe(1);
          expect(light.fog.density).toBeGreaterThan(0);
        }
      }
      animate(3, 11, weather, 0, light);
      expect(u.available.value).toBe(0);
      pool.dispose();
    }
  });
});
