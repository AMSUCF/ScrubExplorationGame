import { audio } from '../audio';
import { ICON } from '../data/icons';
import { portraitUrl } from '../art/url';
import { Mission, STORY } from '../systems/mission';
import { renderIcons } from './icons';

const svg = (d: string) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="${d}"/></svg>`;
const play = svg('M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z');
const pause = svg('M5 4h5v16H5zM14 4h5v16h-5z');

/** These controls stay in place through every cut, including in the illustrated edition. */
export function missionCaption(story: Mission, replay: boolean, advance: () => void, skip: () => void) {
  const root = document.createElement('div');
  root.className = 'mission';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Scrub Bot’s mission');
  root.setAttribute('aria-modal', 'true');
  root.tabIndex = -1;
  root.innerHTML = `
    <div class="mission-controls">
      <button class="mission-sound" aria-label="Sound"></button>
      <button class="mission-pause" aria-label="Pause intro">${pause}</button>
      <button class="mission-skip" aria-label="Skip intro">Skip ${svg('M3 4 14 12 3 20ZM16 4H20V20H16Z')}</button>
    </div>
    <div class="mission-card">
      <img class="mission-portrait" alt=""/>
      <div class="mission-speech" aria-live="polite" aria-atomic="true">
        <strong></strong>
        <p></p>
      </div>
      <button class="mission-next"></button>
      <div class="mission-steps" aria-hidden="true">${STORY.map(() => '<i></i>').join('')}</div>
    </div>`;
  const portrait = root.querySelector('img')!;
  const speaker = root.querySelector('strong')!;
  const line = root.querySelector('p')!;
  const steps = root.querySelectorAll('i');
  const [sound, toggle, finish, next] = root.querySelectorAll('button');
  function showSound() {
    const on = audio.soundOn;
    sound.innerHTML = renderIcons(on ? ICON.sound : ICON.mute);
    sound.setAttribute('aria-pressed', String(on));
  }
  showSound();
  sound.addEventListener('click', () => {
    audio.toggleAll();
    showSound();
  });
  function togglePause() {
    story.paused = !story.paused;
    if (story.paused) audio.dialogue?.pause();
    else audio.dialogue?.resume();
    toggle.innerHTML = story.paused ? play : pause;
    toggle.setAttribute('aria-label', story.paused ? 'Resume intro' : 'Pause intro');
  }
  toggle.addEventListener('click', togglePause);
  finish.addEventListener('click', skip);
  next.addEventListener('click', advance);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      const first = document.activeElement === root;
      if (first || document.activeElement === (e.shiftKey ? sound : next)) {
        e.preventDefault();
        (e.shiftKey ? next : sound).focus();
      }
      return;
    }
    if (e.key === 'Escape') skip();
    else if (e.code === 'ArrowRight' || (e.key === 'Enter' && e.target === root)) {
      if (!e.repeat) advance();
    } else if (e.code === 'Space' && e.target === root) {
      if (!e.repeat) togglePause();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  function update() {
    const { id, actor, line: text } = story.beat;
    root.dataset.shot = id;
    root.dataset.actor = actor;
    portrait.src = portraitUrl(actor);
    speaker.textContent = actor === 'jay' ? 'Florida Scrub-Jay' : 'Scrub Bot';
    line.textContent = text;
    steps.forEach((el, i) => el.classList.toggle('current', i === story.index));
    next.setAttribute('aria-label', story.last ? (replay ? 'Return to title' : 'Begin exploring') : 'Next scene');
    next.innerHTML = story.last ? play : svg('M7 3 11 3 20 12 11 21H7Q5 21 6 19L13 12 6 5Q5 3 7 3Z');
  }
  document.body.appendChild(root);
  root.focus({ preventScroll: true });
  return { update, remove: () => root.remove() };
}
