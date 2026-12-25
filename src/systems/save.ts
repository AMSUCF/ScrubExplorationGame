import { MAP_H, MAP_W, SAVE_KEY, TILE, WATER_TANK } from '../config';
import { flooded, POND, trailTile } from '../data/pond';
import { ROBOT_SPAWN, tileCenter, zoneAt } from '../data/map';
import { emptyFireReport, initialBurnDays } from './fire';
import { addXp } from './progress';
import { GameState, STATE_VERSION, emptyPlantRecord, isAnimal, tileOccupied } from './state';
import { planTasks } from './tasks';
import { rollWeather } from './weather';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Upgrade older saves in place. Add a case here whenever STATE_VERSION is bumped. */
export function migrate(raw: Record<string, unknown>): GameState | null {
  const version = typeof raw.version === 'number' ? raw.version : 0;
  if (version < 1 || version > STATE_VERSION) return null;
  if (version < 2) migrateV1(raw);
  if (version < 3) migrateV2(raw);
  const state = raw as unknown as GameState;
  if (state.entities && state.robot) clearPond(state);
  return state;
}

/** Older saves predate the pond. Move any displaced residents to nearby
 * ground in their own habitat, keeping their ids and restoration progress. */
function clearPond(state: GameState) {
  const bot = state.robot;
  if (flooded(Math.floor(bot.x / TILE), Math.floor((bot.y + 8) / TILE))) {
    bot.y = POND.crossing * TILE - 8;
  }
  for (const e of state.entities) {
    const tx = isAnimal(e) ? Math.floor(e.x / TILE) : e.tx;
    const ty = isAnimal(e) ? Math.floor(e.y / TILE) : e.ty;
    if (isAnimal(e) ? !flooded(tx, ty) : !trailTile(tx, ty)) continue;
    const zone = zoneAt(tx, ty);
    search: for (let r = 1; r < Math.max(MAP_W, MAP_H); r++) {
      for (let y = Math.max(1, ty - r); y <= Math.min(MAP_H - 2, ty + r); y++) {
        for (let x = Math.max(1, tx - r); x <= Math.min(MAP_W - 2, tx + r); x++) {
          if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r || zoneAt(x, y) !== zone || tileOccupied(state, x, y)) continue;
          if (isAnimal(e)) Object.assign(e, tileCenter(x, y));
          else { e.tx = x; e.ty = y; }
          break search;
        }
      }
    }
  }
  state.fires = state.fires.filter(f => !trailTile(f.tx, f.ty));
  state.firebreaks = state.firebreaks.filter(f => !trailTile(f.tx, f.ty));
}

/** v1 → v2: the pod home, populations, collections and wordless postcards. */
function migrateV1(raw: Record<string, unknown>): void {
  const s = raw as unknown as GameState & { selectedSeed?: unknown };
  delete s.selectedSeed;
  s.hydroUpgrades = 0;
  s.vaseUpgrades = 0;
  s.homeLevel = 0;
  s.sprigs = emptyPlantRecord();
  s.vases = [[]];
  s.photos = [];
  s.sightings = {};
  s.sightedToday = [];
  s.location = 'outside';
  s.introSeen = true;
  s.robot = { ...ROBOT_SPAWN };
  s.populations = Object.fromEntries(s.returned.map((sp) => [sp, 1]));
  s.history = [{ day: s.day, pop: { ...s.populations } }];
  // Old postcards were text; there's no picture to draw for them.
  s.postcards = [];
  s.version = 2;
}

/** v2 → v3: seasons and weather, fire history, edge arrivals, levels, tasks and mini-game records. */
function migrateV2(raw: Record<string, unknown>): void {
  const s = raw as unknown as GameState;
  s.seed ??= 1;
  s.day ??= 1;
  s.entities ??= [];
  s.trays ??= [];
  s.seeds ??= emptyPlantRecord();
  s.seedlings ??= emptyPlantRecord();
  s.returned ??= [];
  s.parts ??= 0;
  s.stats ??= { invasivesRemoved: 0, trashCollected: 0, planted: 0, relocated: 0 };
  s.weather = rollWeather(s.seed, s.day);
  // The past fires are laid out as of today, so an older scrub still has ready and overdue areas.
  s.burned = initialBurnDays(s.seed).map((d) => d + s.day - 1);
  s.fires = [];
  s.firebreaks = [];
  s.seedbank = [];
  s.fireToday = emptyFireReport();
  s.water = WATER_TANK;
  s.waterMax = WATER_TANK;
  s.portraits = {};
  s.guests = [];
  s.bagItems = Array.from({ length: s.bag ?? 0 }, () => 'bottle' as const);
  // Credit the care already given, so returning players start at a fitting level.
  s.xp = 0;
  s.level = 1;
  const st = s.stats;
  addXp(s, st.invasivesRemoved * 2 + st.trashCollected * 2 + st.planted * 5 + st.relocated * 4 + (s.returned?.length ?? 0) * 25);
  s.tasks = planTasks(s);
  s.version = 3;
}

export function saveGame(state: GameState, storage: Storage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(storage: Storage | null = defaultStorage()): GameState | null {
  if (!storage) return null;
  try {
    const text = storage.getItem(SAVE_KEY);
    if (!text) return null;
    return migrate(JSON.parse(text));
  } catch {
    return null;
  }
}

export function clearSave(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(SAVE_KEY);
  } catch {
    // Storage unavailable — nothing to clear.
  }
}
