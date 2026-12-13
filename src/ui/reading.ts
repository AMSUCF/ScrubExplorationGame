import { assetUrl } from '../art/url';
import { audio } from '../audio';
import type { Clip } from '../data/lines';

// Fetch only the pages the player opens. Retain a few for instant replays, including
// decoded buffers via Dialogue's weak cache. Standalone uses the same URLs as blobs.
const recent = new Map<Clip, Promise<ArrayBuffer>>();
function loadClip(id: Clip): Promise<ArrayBuffer> {
  let request = recent.get(id);
  if (request) recent.delete(id);
  else {
    request = fetch(assetUrl(`voices/${id}.mp3`)).then((r) => {
      if (!r.ok) throw Error(`Cannot load ${id}`);
      return r.arrayBuffer();
    });
    if (recent.size >= 10) recent.delete(recent.keys().next().value!);
  }
  recent.set(id, request);
  return request;
}

export const listen = `<button type="button" data-listen aria-label="Listen">
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
    <path class="read-play" d="M3 9h4l6-5v16l-6-5H3z M16 7q5 5 0 10l-1.5-1.5q3.4-3.5 0-7z M19 4q8 8 0 16l-1.5-1.5q6.5-6.5 0-13z"/>
    <rect class="read-stop" x="5" y="5" width="14" height="14" rx="3"/>
  </svg><span>Listen</span></button>`;

type Reading = { button: HTMLButtonElement; clips: Clip[] };
let current: Reading | undefined;

function paint(button: HTMLButtonElement, playing: boolean) {
  const label = playing ? 'Stop' : 'Listen';
  button.classList.toggle('is-reading', playing);
  button.querySelector('span')!.textContent = label;
  const subject = button.dataset.listen;
  const action = playing ? 'Stop reading' : audio.voiceOn ? 'Listen' : 'Turn on voices and listen';
  button.setAttribute('aria-label', subject ? `${action} · ${subject}` : action);
}

export function readingIn(owner: HTMLElement): boolean {
  return !!current && owner.contains(current.button);
}

export function stopReading(owner?: HTMLElement): void {
  if (!current || (owner && !owner.contains(current.button))) return;
  paint(current.button, false);
  current = undefined;
  audio.dialogue?.stop();
  audio.setReading(false);
}

audio.onChange(() => {
  if (!audio.voiceOn) stopReading();
  document.querySelectorAll<HTMLButtonElement>('[data-listen]').forEach(b => paint(b, b === current?.button));
});

async function play(reading: Reading, index = 0): Promise<void> {
  const id = reading.clips[index];
  if (!id || !audio.dialogue) return stopReading();
  try {
    const bytes = await loadClip(id);
    // The player may have closed the page or started another line during the fetch.
    if (current !== reading) return;
    if (!reading.button.isConnected || reading.button.closest('[hidden], .out, .behind')) return stopReading();
    audio.setReading(true);
    audio.dialogue.cue(bytes, 0, false, () => {
      if (current === reading) void play(reading, index + 1);
    });
  } catch {
    recent.delete(id);
    if (current === reading) stopReading();
  }
}

/** One reader for the whole game. Replacing a page never queues up stale narration. */
export function bindVoice(owner: HTMLElement, clips: Clip | Clip[], auto = true, subject = ''): void {
  const button = owner.querySelector<HTMLButtonElement>('[data-listen]')!;
  button.dataset.listen = subject;
  stopReading(button);
  const start = () => {
    stopReading();
    if (!audio.dialogue) return;
    current = { button, clips: Array.isArray(clips) ? clips : [clips] };
    paint(button, true);
    void play(current);
  };
  button.onclick = () => {
    if (current?.button === button) return stopReading();
    audio.unlock();
    if (!audio.voiceOn) audio.toggle('voice');
    start();
  };
  paint(button, false);
  if (auto && audio.voiceOn && !button.closest('[hidden], .behind')) start();
}
