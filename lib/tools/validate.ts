import type { Measurements } from '@/lib/mesh/measure';
import type { SettingsRow } from '@/lib/types';

export const OVERHANG_AREA_LIMIT_PERCENT = 5;
export const OVERHANG_ANGLE_LIMIT_DEG = 45;

export function applyDefaults(material?: string, color?: string): { material: string; color: string; defaulted: string[] } {
  const defaulted: string[] = [];
  const mat = material?.trim();
  const col = color?.trim();
  if (!mat) defaulted.push('material');
  if (!col) defaulted.push('color');
  return { material: mat || 'PLA', color: col || 'white', defaulted };
}

interface Profile { nozzle: [number, number]; bed: [number, number]; maxSpeed: number; def: [number, number] }
const GENERIC: Profile = { nozzle: [150, 320], bed: [0, 120], maxSpeed: 300, def: [210, 60] };
const PROFILES: [RegExp, Profile][] = [
  [/\bpla\b/i, { nozzle: [190, 230], bed: [0, 70], maxSpeed: 300, def: [210, 60] }],
  [/petg/i, { nozzle: [220, 250], bed: [70, 90], maxSpeed: 300, def: [240, 80] }],
  [/\b(abs|asa)\b/i, { nozzle: [230, 260], bed: [90, 110], maxSpeed: 300, def: [245, 100] }],
  [/tpu|flex/i, { nozzle: [210, 240], bed: [30, 60], maxSpeed: 40, def: [225, 50] }],
  [/nylon|\bpa\d*\b/i, { nozzle: [240, 280], bed: [70, 90], maxSpeed: 300, def: [260, 80] }],
  [/\bpc\b|polycarbonate/i, { nozzle: [260, 310], bed: [100, 120], maxSpeed: 300, def: [285, 110] }],
];
const profileFor = (material: string): Profile => PROFILES.find(([re]) => re.test(material))?.[1] ?? GENERIC;
const clamp = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, v));

/** Enforce the supports rule in code, whatever the agent said. Returns a corrected copy. */
export function validateSettings(m: Measurements, row: SettingsRow): { row: SettingsRow; corrections: string[] } {
  const corrections: string[] = [];
  const out: SettingsRow = { ...row };
  const needsSupports =
    m.overhangAreaPercent > OVERHANG_AREA_LIMIT_PERCENT || m.maxOverhangDegFromVertical > OVERHANG_ANGLE_LIMIT_DEG;
  if (needsSupports && !row.supports) {
    out.supports = true;
    corrections.push(
      `supports set to true: overhang area ${m.overhangAreaPercent}% (limit ${OVERHANG_AREA_LIMIT_PERCENT}%) and max overhang ${m.maxOverhangDegFromVertical} degrees (limit ${OVERHANG_ANGLE_LIMIT_DEG}).`,
    );
  }

  const prof = profileFor(row.material);
  const nums = (row.temps.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (nums.length < 2) {
    out.temps = `${prof.def[0]}/${prof.def[1]}`;
    corrections.push(`temperature could not be read, set to the ${row.material} default ${out.temps}.`);
  } else {
    const nozzle = clamp(nums[0], prof.nozzle);
    const bed = clamp(nums[1], prof.bed);
    if (nozzle !== nums[0]) corrections.push(`nozzle temperature ${nums[0]} moved to ${nozzle} (range for ${row.material}: ${prof.nozzle[0]} to ${prof.nozzle[1]}).`);
    if (bed !== nums[1]) corrections.push(`bed temperature ${nums[1]} moved to ${bed} (range for ${row.material}: ${prof.bed[0]} to ${prof.bed[1]}).`);
    if (nozzle !== nums[0] || bed !== nums[1]) out.temps = `${nozzle}/${bed}`;
  }
  const sp = Number((row.speed.match(/\d+(?:\.\d+)?/) ?? [])[0]);
  if (!Number.isFinite(sp)) {
    out.speed = '60 mm/s';
    corrections.push('print speed could not be read, set to 60 mm/s.');
  } else {
    const s = clamp(sp, [10, prof.maxSpeed]);
    if (s !== sp) { out.speed = `${s} mm/s`; corrections.push(`print speed ${sp} moved to ${s} mm/s (limit for ${row.material}: 10 to ${prof.maxSpeed}).`); }
  }
  return { row: out, corrections };
}

/** Reduce an untrusted file name to [\w.-]{1,80}, keeping a short extension. */
export function sanitizeFileName(name: string): string {
  const extMatch = /\.[A-Za-z0-9]{1,5}$/.exec(name);
  const ext = extMatch ? extMatch[0].toLowerCase() : '';
  const stem = (extMatch ? name.slice(0, -ext.length) : name)
    .replace(/[^\w.-]+/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '');
  const base = (stem || 'model').slice(0, 80 - ext.length);
  return base + ext;
}
