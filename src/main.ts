import { artUrl } from './art/url';
import { stage } from './three/stage';
import '@fontsource/lilita-one/latin-400.css';
import Phaser from 'phaser';
import './style.css';
import './refinement.css';
import './minigames.css';
import './seasons.css';
import './tutorial.css';
import './scrub.css';
import './mission.css';
import './reading.css';
import './activities.css';
import { audio } from './audio';
import { BootScene } from './scenes/BootScene';
import { HomeScene } from './scenes/HomeScene';
import { IntroScene } from './scenes/IntroScene';
import type { PlayScene } from './scenes/PlayScene';
import { WorldScene } from './scenes/WorldScene';
import { services } from './services';
import { Coach } from './ui/coach';
import { Hud } from './ui/hud';
import { initKeyboard } from './ui/input';
import * as fire from './systems/fire';
import * as progress from './systems/progress';
import { nightTick } from './systems/dayCycle';
import * as tutorial from './systems/tutorial';

// Render at the device pixel ratio so the art stays crisp on phones. @3x phones (most iPhones) get their
// full resolution, since a 2x canvas stretched 1.5x by the browser looks soft. Devices that report under
// 4 GB of memory stay at 2x: a 3x canvas has 2.25 times the pixels to fill and hold.
const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
const dpr = Math.min(window.devicePixelRatio || 1, memory < 4 ? 2 : 3);
const parent = document.getElementById('game')!;
// CSS resolves relative URLs against the stylesheet in assets/, one level below the game.
const tappingHand = new URL(artUrl('ui_pointer.png'), document.baseURI);
document.documentElement.style.setProperty('--tapping-hand', `url("${tappingHand.href}")`);

function viewport(): { w: number; h: number } {
  return { w: parent.clientWidth || window.innerWidth, h: parent.clientHeight || window.innerHeight };
}

const { w, h } = viewport();
const game = new Phaser.Game({
  type: new URLSearchParams(location.search).has('flat') ? Phaser.AUTO : Phaser.CANVAS,
  parent,
  backgroundColor: '#6f8a5c',
  scale: {
    mode: Phaser.Scale.NONE,
    width: Math.round(w * dpr),
    height: Math.round(h * dpr),
    zoom: 1 / dpr,
  },
  fps: { panicMax: 2, deltaHistory: 3 },
  physics: { default: 'arcade', arcade: { debug: false } },
  input: { keyboard: false, mouse: true, touch: true, activePointers: 2 },
  // zoom !== 1 would otherwise switch Phaser into pixel-art mode (nearest sampling, rounded positions),
  // which makes the painted ground and sprites blocky on high-DPI phones. Multisampling only smooths
  // Graphics strokes, which high-DPI screens already draw finely, so they skip its memory and fill cost.
  render: { antialias: true, antialiasGL: dpr === 1, roundPixels: false, pixelArt: false },
  scene: [BootScene, IntroScene, WorldScene, HomeScene],
});
game.registry.set('dpr', dpr);

/** Whichever play space (outdoors or the pod) is running. */
const active = (): PlayScene | null =>
  (['World', 'Home'] as const).map((k) => game.scene.getScene(k) as PlayScene).find((s) => s?.scene.isActive()) ?? null;
services.hud = new Hud(document.getElementById('ui')!, {
  onGuide: () => void active()?.openGuide(),
  onMenu: () => void active()?.openPause(),
  onTasks: () => active()?.tutorialMoment('tasks'),
});
services.hud.setVisible(false);
services.coach = new Coach(services.hud.root);
initKeyboard();

const resize = () => {
  const v = viewport();
  game.scale.resize(Math.round(v.w * dpr), Math.round(v.h * dpr));
};
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);

// Browsers only allow sound after a gesture: start (or resume) audio on any tap or key.
for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(ev, () => audio.unlock(), { capture: true });

// Stop iOS double-tap zoom and pinch gestures from hijacking play.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// `?debug` exposes the game for automated smoke tests and console poking (fire, progress and tutorial helpers too).
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, { __stage: () => stage, __game: game, __audio: audio, __systems: { ...fire, ...progress, ...tutorial, nightTick } });
}
