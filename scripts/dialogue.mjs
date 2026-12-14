// Read the same captions that the game displays. Run with Node 22.18+.
import { STORY } from '../src/systems/mission.ts';
import { LINES } from '../src/data/lines.ts';
import { GUIDE } from '../src/data/species.ts';

const lines = {};
for (const { id, actor, line } of STORY) lines[id] = { actor, line };
for (const [id, line] of Object.entries(LINES)) {
  lines[id] = { actor: id.startsWith('jay-') ? 'jay' : 'robot', line };
}
for (const g of GUIDE) {
  lines['find-' + g.id] = { actor: 'jay', line: [g.name + '.', g.facts[0], g.helped].join(' ') };
  lines['more-' + g.id] = { actor: 'jay', line: g.facts.slice(1).join(' ') };
}
console.log(JSON.stringify(lines, null, 2));
