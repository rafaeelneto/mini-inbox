import { describe, expect, it } from 'vitest';
import { countSegments } from './sms';

describe('countSegments', () => {
  it('returns zero segments for an empty message', () => {
    expect(countSegments('')).toMatchObject({ segments: 0, encoding: 'GSM-7', remaining: 160 });
  });

  it.each([
    ['160 GSM-7 chars fit in one segment', 'a'.repeat(160), 'GSM-7', 1],
    ['161 GSM-7 chars need two', 'a'.repeat(161), 'GSM-7', 2],
    ['306 GSM-7 chars fill exactly two parts', 'a'.repeat(306), 'GSM-7', 2],
    ['307 GSM-7 chars need three', 'a'.repeat(307), 'GSM-7', 3],
    ['70 UCS-2 chars fit in one segment', 'ã'.repeat(70), 'UCS-2', 1],
    ['71 UCS-2 chars need two', 'ã'.repeat(71), 'UCS-2', 2],
    ['134 UCS-2 chars fill exactly two parts', 'ã'.repeat(134), 'UCS-2', 2],
    ['135 UCS-2 chars need three', 'ã'.repeat(135), 'UCS-2', 3],
  ] as const)('%s', (_label, text, encoding, segments) => {
    expect(countSegments(text)).toMatchObject({ encoding, segments });
  });

  it('counts extension characters like € as two septets', () => {
    expect(countSegments('a'.repeat(158) + '€')).toMatchObject({ units: 160, segments: 1 });
    expect(countSegments('a'.repeat(159) + '€')).toMatchObject({ units: 161, segments: 2 });
  });

  it('never splits an escape pair across segments', () => {
    expect(countSegments('a'.repeat(152) + '€' + 'a'.repeat(152))).toMatchObject({ units: 306, segments: 3 });
  });

  it('switches the whole message to UCS-2 for one Portuguese accent', () => {
    const info = countSegments('Olá, sua matrícula foi confirmada');
    expect(info.encoding).toBe('UCS-2');
    expect(info.nonGsmChars).toEqual(['á', 'í']);
  });

  it('counts an emoji as two UTF-16 units', () => {
    expect(countSegments('a'.repeat(69) + '😀')).toMatchObject({ encoding: 'UCS-2', units: 71, segments: 2 });
  });
});
