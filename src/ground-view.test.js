import { describe, expect, test } from 'vitest';

import { getExactTime } from './exactaclock.js';
import { zoneDrawing, zoneLabel, zoneMarks } from './ground-view.js';

const at = lng =>
  getExactTime({ lat: -17, lng }, new Date('2026-12-28T12:00Z'));
const marks = lng =>
  zoneMarks(at(lng).timezone).map(({ lng: line, noon }) => [line, noon]);

describe('the drawing of a zone', () => {
  test('puts half an hour at both edges of a whole zone', () => {
    expect(marks(13)).toEqual([
      [7.5, '12:30'],
      [15, '12:00'],
      [22.5, '11:30']
    ]);
  });

  test('puts noon, not half past, where the date line cuts a zone', () => {
    expect(marks(177.4)).toEqual([
      [172.5, '12:30'],
      [180, '12:00']
    ]);
    expect(marks(-176.2)).toEqual([
      [-180, '12:00'],
      [-172.5, '11:30']
    ]);
  });

  test('draws half a zone half as wide, and says so', () => {
    const width = lng =>
      Number(zoneDrawing(at(lng)).match(/<rect[^>]* width="([\d.]+)"/)[1]);
    expect(width(177.4)).toBe(width(13) / 2);
    expect(width(-176.2)).toBe(width(13) / 2);
    expect(zoneLabel(at(177.4).timezone)).toBe(
      'Half a time zone, cut by the date line. The average sun is highest at 12:30 at 172.5° E, 12:00 at 180°.'
    );
  });
});
