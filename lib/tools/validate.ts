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
