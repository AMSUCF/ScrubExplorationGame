import type { PlantForm, Phase } from '../data/plantCycles';
import plantSheets from './plantSheets.json';

export function plantFrame(form: PlantForm, phase: Phase, juvenile = false) {
  const sheet = plantSheets.find(s => !!s.juvenile === juvenile && s.rows.includes(form))!;
  const row = sheet.rows.indexOf(form);
  return { sheet, row, frame: row * 4 + phase };
}
