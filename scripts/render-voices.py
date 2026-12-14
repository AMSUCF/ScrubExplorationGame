"""Render selected game lines locally. See README for the optional voice tools."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess
import time

import numpy as np
import torch
from pocket_tts import TTSModel

ROOT = Path(__file__).resolve().parents[1]
CAST = {'robot': 'alba', 'jay': 'azelma'}
# The opening is timed to the animation. Keep its chosen takes at their original speed.
STORY_TAKES = {'acorn': 128, 'grass': 128, 'nest': 127, 'arrival': 127, 'restore': 127}
# Extra animation in questions, a quieter delivery for the last two lines.
QUIET = {'nest', 'restore', 'sleep', 'sleepIn', 'oneNight', 'rest', 'win', 'finale', 'scope', 'level'}
# Pronunciation hints only. Keep the written names in the captions.
SAY = {
    'cogon': 'co-gone', 'natal': 'na-TAHL', 'WASD': 'W, A, S, D',
    'tegu': 'tay-goo', 'tegus': 'tay-goos', 'anole': 'uh-no-lee', 'anoles': 'uh-no-lees',
    'bulbil': 'bull bill', 'bulbils': 'bull bills', 'sow': 'sew',
    'scutes': 'skewts', 'dewlap': 'dew lap', 'rhizomes': 'rye-zomes',
}


def spoken(line):
    for word, sound in SAY.items():
        line = re.sub(r'\b' + word + r'\b', sound, line, flags=re.I)
    return line


def record(model, state, key, actor, line, seed):
    torch.manual_seed(seed)
    model.temp = (0.36 if key in QUIET or key == 'arrival' else
                  0.49 if '?' in line or '!' in line else 0.39)
    x = model.generate_audio(state, spoken(line)).numpy()
    # A short edge fade keeps starts and releases clean without cutting off breaths.
    x[:96] *= np.linspace(0, 1, 96)
    x[-300:] *= np.linspace(1, 0, 300)
    sr = model.sample_rate
    if actor == 'robot':
        # Keep the main vocal dry. Two quiet, detuned echoes suggest a tiny speaker.
        t = np.arange(len(x)) / sr
        short = np.interp(t - .011 + .0008 * np.sin(2 * np.pi * 3.5 * t), t, x, left=0)
        long = np.interp(t - .018 + .0006 * np.cos(2 * np.pi * 4.7 * t), t, x, left=0)
        x = x * (1 + .055 * np.sin(2 * np.pi * 37 * t)) + .115 * short + .064 * long
    # Leave the jay more time on the quiet line about the nest.
    rate = (1.09 if actor == 'robot' else 1.025) if key not in QUIET else (1.065 if actor == 'robot' else 1)
    return np.pad(x, [480, 850]).astype('<f4'), round(sr * rate)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ids', nargs='+', help='Clip IDs, or all for the full cast')
    parser.add_argument('--output', type=Path, default=ROOT / 'public' / 'voices')
    parser.add_argument('--model-dir', type=Path, help='Offline Pocket TTS bundle with local.yaml and voices/')
    parser.add_argument('--threads', type=int, default=2)
    parser.add_argument('--seed', type=int, help='Audition another reading')
    args = parser.parse_args()
    script = ROOT / 'scripts' / 'dialogue.mjs'
    lines = json.loads(subprocess.check_output(['node', '--experimental-strip-types', str(script)]))
    keys = list(lines) if args.ids == ['all'] else args.ids
    for key in keys:
        if key not in lines:
            parser.error(f'Unknown clip {key}')
    args.output.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(args.threads)
    torch.set_num_interop_threads(1)
    bundle = args.model_dir
    model = TTSModel.load_model(config=bundle / 'local.yaml') if bundle else TTSModel.load_model(language='english')
    voices = {
        actor: model.get_state_for_audio_prompt(bundle / 'voices' / (name + '.safetensors') if bundle else name)
        for actor, name in CAST.items()
    }
    for key in keys:
        line, actor = lines[key]['line'], lines[key]['actor']
        start = time.monotonic()
        seed = args.seed if args.seed is not None else STORY_TAKES.get(key, int(hashlib.sha256(key.encode()).hexdigest()[:7], 16))
        raw, rate = record(model, voices[actor], key, actor, line, seed)
        # Match playback levels while preserving contrasts within a performance.
        filters = 'highpass=f=88,equalizer=f=2900:t=q:w=1:g=1.2,loudnorm=I=-17:TP=-2:LRA=9,aresample=24000'
        # Slow only the rushed readings. Preserve pitch and leave room for short pauses.
        pace = len(line.split()) * rate / len(raw)
        if key not in STORY_TAKES and pace > 3.26:
            filters = f'atempo={max(0.81, 3.05 / pace):.4f},' + filters
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
                        '-ac', '1', '-i', 'pipe:0', '-af', filters, '-c:a', 'libmp3lame', '-b:a', '64k',
                        str(args.output / (key + '.mp3'))], input=raw.tobytes(), check=True)
        print(f'{key} {len(raw)/rate:.2f}s in {time.monotonic()-start:.2f}s', flush=True)


if __name__ == '__main__':
    main()
