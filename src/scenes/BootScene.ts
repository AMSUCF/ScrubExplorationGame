import { artUrl, assetUrl, portraitUrl } from '../art/url';
import plantSheets from '../art/plantSheets.json';
import { stage } from '../three/stage';
import { cover } from '../three/cover';
import Phaser from 'phaser';
import { DOM_ONLY, generateEffectTextures } from '../art/effects';
import { buildGround, generateTextures } from '../art/placeholders';
import { services } from '../services';
import { STORY } from '../systems/mission';
import { loadGame } from '../systems/save';
import { GameState, newGame } from '../systems/state';
import { showTitle } from '../ui/overlays';

export function startGame(scene: Phaser.Scene, state: GameState): void {
  if (!state.introSeen) scene.scene.start('Intro', { state });
  else if (state.location === 'home') scene.scene.start('Home', { state, spawn: 'cradle' });
  else scene.scene.start('World', { state });
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  /**
   * Queue any finished illustrations listed in public/art/manifest.json (missing files are fine).
   * Art only the DOM shows is fetched by URL after the game starts, so it doesn't hold up the title.
   */
  preload(): void {
    if (!stage) {
      for (const { key, size } of plantSheets) {
        this.load.spritesheet('art:' + key, artUrl(key + '.webp'), { frameWidth: size, frameHeight: size });
      }
      for (const actor of ['robot', 'jay'] as const) this.load.image(actor + '-portrait', portraitUrl(actor));
    }
    this.load.json('art-manifest', artUrl('manifest.json'));
    for (const { id } of STORY) this.load.binary('voice:' + id, assetUrl(`voices/${id}.mp3`));
    this.load.on('filecomplete-json-art-manifest', (_key: string, _type: string, keys: unknown) => {
      if (!Array.isArray(keys)) return;
      // Three supplies the visible world. Logical sprites can use the existing small
      // procedural textures for dimensions and state. Cards fetch the real art by URL.
      if (!stage) {
        for (const k of keys) {
          if (typeof k === 'string' && !DOM_ONLY.has(k)) this.load.image(`art:${k}`, artUrl(k + '.png'));
        }
      }

      // Until the manifest has queued every file, Phaser's progress can jump from 100% back to 0%.
      const track = document.querySelector<HTMLElement>('.loading-track');
      const fill = track?.querySelector<HTMLElement>('.loading-fill');
      if (track && fill) this.load.on('progress', (progress: number) => {
        track.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
        fill.style.transform = `scaleX(${progress})`;
      });
    });
    this.load.on('loaderror', (file: Phaser.Loader.File) => console.warn(`Art not loaded: ${file.key}`));
  }

  update(_time: number, delta: number): void {
    stage?.render(delta);
  }

  async create(): Promise<void> {
    const artKeys = new Set<string>(this.cache.json.get('art-manifest') as string[]);
    generateTextures(this);
    generateEffectTextures(this, artKeys);
    const cache = new Map<string, string>();
    services.icon = (key) => {
      if (key === 'robot') return portraitUrl('robot');
      if (key === 'pod0') return portraitUrl('pod');
      // DOM cards get the full 4x illustration, with no canvas downsampling or base64 copies.
      if (artKeys.has(key)) return artUrl(key + '.png');
      let url = cache.get(key);
      if (!url) {
        url = this.textures.exists(key) ? (this.textures.getBase64(key) as string) : '';
        cache.set(key, url);
      }
      return url;
    };

    const loading = document.querySelector<HTMLElement>('.app-loading');
    const preparing = (label: string) => {
      if (!loading) return;
      loading.querySelector('#loading-label')!.textContent = label;
      loading.querySelector('.loading-track')!.removeAttribute('aria-valuenow');
      loading.querySelector<HTMLElement>('.loading-fill')!.style.removeProperty('transform');
    };
    if (stage) {
      const trail = cover();
      // Let the driver compile the lighting and material programs together.
      // Keep the battery moving until the first view can actually be drawn.
      if (stage.renderer.extensions.has('KHR_parallel_shader_compile')) {
        preparing('Opening the preserve');
        await stage.renderer.compileAsync(trail.scene, trail.camera);
      }
      stage.display(trail);
    }
    const saved = loadGame();
    const title = showTitle(!!saved);
    loading?.remove();
    // The large ground is painted while the title is up (after it has had a frame to appear).
    let groundReady = false;
    const ground = new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      .then(() => stage ? undefined : buildGround(this))
      // buildGround falls back to plain sand itself; this only guards the game start.
      .catch((e) => console.warn('No ground texture.', e))
      .then(() => void (groundReady = true));
    let choice = await title;
    while (choice.start === 'story') {
      // Replay has no game state, so it cannot replace a save or advance the tutorial.
      await ground;
      await new Promise<void>((resolve) => {
        this.events.once(Phaser.Scenes.Events.WAKE, () => resolve());
        this.scene.launch('Intro', { replay: true });
        this.scene.sleep();
      });
      stage?.display(cover());
      choice = await showTitle(!!saved);
    }
    // A very quick tap on a slow device: bring the loading screen back for the last moment.
    if (!groundReady && loading) {
      preparing('Unrolling the scrub');
      document.body.appendChild(loading);
    }
    await ground;
    loading?.remove();
    startGame(this, choice.start === 'continue' && saved ? saved : newGame(undefined, { tutorial: choice.start === 'new' && choice.tutorial }));
    if (stage) return;
    // Warm the cache for the DOM-only art, so cards and mini-games open with their pictures ready. One
    // file at a time, the big dig sand last, so the first HUD icons aren't kept waiting on a slow link.
    void (async () => {
      for (const k of [...DOM_ONLY].sort((a, b) => +(a === 'dig_sand') - +(b === 'dig_sand'))) {
        if (!artKeys.has(k)) continue;
        await new Promise<void>((done) => {
          const img = new Image();
          img.onload = img.onerror = () => done();
          img.src = services.icon(k);
        });
      }
    })();
  }
}
