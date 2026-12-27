import { helpLeaf, horn, scrubLogo, storyBook } from '../art/trail';
import { artUrl } from '../art/url';
import { audio } from '../audio';
import type { Friend } from '../three/cover';
import { stage } from '../three/stage';

const cast: Record<Friend, string> = {
  bot: 'Wave to Scrub Bot',
  jay: 'Play with the scrub-jay',
  tortoise: 'Say hello to the tortoise',
  butterfly: 'Follow the butterfly',
};
const friends = Object.keys(cast) as Friend[];

/** Leave room for the taller start options while keeping the cast in view. */
export function frameChoices(choosing: boolean) {
  if (!stage?.cast) return;
  stage.cast.choosing = choosing;
  if (innerWidth < .94 * innerHeight) stage.render(0);
}

export function welcome(hasSave: boolean) {
  return `${stage ? '' : `<picture>
      <source media="(max-aspect-ratio: 65/100)" srcset="${artUrl('splash-tall.webp')}" />
      <source media="(max-aspect-ratio: 94/100)" srcset="${artUrl('splash-tablet.webp')}" />
      <img class="title-landscape" src="${artUrl('splash.webp')}" alt="" />
    </picture>`}
    <main class="title-copy">
      <h1 aria-label="Scrub Bot, Florida Scrub Preserve">${scrubLogo}</h1>
      <div class="title-actions">
        <button class="title-start" data-act="${hasSave ? 'continue' : 'new'}">
          <svg viewBox="0 0 46 52" class="launch" aria-hidden="true">
            <path d="M5 11Q5 2 13 6L40 21Q47 26 40 31L13 46Q5 50 5 41Z" fill="currentColor"/>
            <path d="M11 18V11L23 18" stroke="#fff7bb" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
          </svg><span>${hasSave ? 'Continue' : 'Play'}</span>
        </button>
        ${hasSave ? '<button class="title-new" data-act="new" aria-live="polite">New game</button>' : ''}
      </div>
      <div class="title-controls">
        <button class="title-story" data-act="story" aria-label="Watch opening story">${storyBook}<span>Story</span></button>
        <button class="title-sound" data-act="sound" aria-label="Sound" aria-pressed="${audio.soundOn}" title="Sound">${horn}<span>Sound</span></button>
        <button data-act="help" aria-label="Help" title="How to play">${helpLeaf}<span>Help</span></button>
      </div>
    </main>
    <div class="title-friends">${friends.map(f => `<button class="friend" data-friend="${f}" aria-label="${cast[f]}">
      <svg aria-hidden="true" viewBox="0 0 54 44" fill="none" stroke-linecap="round">
        <path d="M9 31L4 13M24 25L31 6M36 33L49 23" stroke="#183929" stroke-width="9"/>
        <path d="M9 31L4 13M24 25L31 6M36 33L49 23" stroke="#fff17c" stroke-width="4"/>
      </svg>
    </button>`).join('')}</div>`;
}

export function meetFriends(root: HTMLElement) {
  const targets = {} as Record<Friend, HTMLButtonElement>;
  const troupe = stage?.cast;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const f of friends) {
    const button = root.querySelector<HTMLButtonElement>(`[data-friend="${f}"]`)!;
    targets[f] = button;
    button.addEventListener('click', () => {
      if (f === 'bot') audio.robot('happy');
      else if (f === 'butterfly') audio.sfx('discovery', { vol: .65 });
      else audio.animal(f);
      if (!reduced.matches) troupe?.play(f);
      button.classList.remove('greeting');
      void button.offsetWidth;
      button.classList.add('greeting');
    });
  }
  troupe?.bind(targets);
  // On the illustrated cover the cast is still clickable and calls back.
  audio.ambient('day');
  return () => troupe?.bind();
}
