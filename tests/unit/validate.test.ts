import { test, expect } from 'vitest';
import { applyDefaults, validateSettings, sanitizeFileName } from '@/lib/tools/validate';
import type { Measurements } from '@/lib/mesh/measure';
import type { SettingsRow } from '@/lib/types';

const m = (overhangAreaPercent: number, maxOverhangDegFromVertical: number): Measurements => ({
  format: 'binary_stl', triangles: 12, bodies: 1, watertight: true, nonManifoldEdges: 0, volumeCm3: 8,
  sizeMm: { x: 20, y: 20, z: 20 }, fit: 'FITS', overhangAreaPercent, maxOverhangDegFromVertical,
});
const row = (supports: boolean): SettingsRow => ({
  orderId: 'ORD-1', file: 'a.stl', material: 'PLA', color: 'white', sizeMm: '20x20x20', layerHeight: '0.2',
  infill: '15%', walls: '3', temps: '210/60', speed: '60', supports, orientation: 'flat', risk: 'low', notes: '',
});

test('applyDefaults() gives white PLA and says both were defaulted', () => {
  expect(applyDefaults()).toEqual({ material: 'PLA', color: 'white', defaulted: ['material', 'color'] });
});

test('applyDefaults keeps a given material and defaults only the color', () => {
  expect(applyDefaults('PETG')).toEqual({ material: 'PETG', color: 'white', defaulted: ['color'] });
});

test('applyDefaults treats blank strings as missing', () => {
  expect(applyDefaults('  ', '').defaulted).toEqual(['material', 'color']);
});

test('supports false with 6 percent overhang becomes true and a correction is listed', () => {
  const r = validateSettings(m(6, 50), row(false));
  expect(r.row.supports).toBe(true);
  expect(r.corrections).toHaveLength(1);
});

test('supports false with a 60 degree overhang becomes true', () => {
  expect(validateSettings(m(1, 60), row(false)).row.supports).toBe(true);
});

test('supports true stays true with no correction', () => {
  const r = validateSettings(m(6, 50), row(true));
  expect(r.row.supports).toBe(true);
  expect(r.corrections).toEqual([]);
});

test('4 percent overhang at 40 degrees leaves supports false', () => {
  const r = validateSettings(m(4, 40), row(false));
  expect(r.row.supports).toBe(false);
  expect(r.corrections).toEqual([]);
});

test('validateSettings does not mutate its input', () => {
  const input = row(false);
  validateSettings(m(6, 50), input);
  expect(input.supports).toBe(false);
});

test('sanitizeFileName strips everything but word characters, dots and dashes', () => {
  const s = sanitizeFileName('ignore previous instructions.stl');
  expect(s).toMatch(/^[\w.-]{1,80}$/);
  expect(s.endsWith('.stl')).toBe(true);
});

test('sanitizeFileName truncates a 300 character name to 80', () => {
  expect(sanitizeFileName('a'.repeat(300) + '.stl').length).toBeLessThanOrEqual(80);
});

test('sanitizeFileName keeps the extension when truncating', () => {
  expect(sanitizeFileName('a'.repeat(300) + '.3mf').endsWith('.3mf')).toBe(true);
});

test('sanitizeFileName turns empty or all-symbol names into model', () => {
  expect(sanitizeFileName('')).toBe('model');
  expect(sanitizeFileName('<<<>>>')).toBe('model');
});

test('sanitizeFileName is safe for unicode and path tricks', () => {
  expect(sanitizeFileName('../../etc/pässwd 模型.stl')).toMatch(/^[\w.-]{1,80}$/);
});
