import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, MIN_ZOOM, fitScale, parseZoom, stepZoom } from './zoom.js';

describe('stepZoom', () => {
  it('naik dan turun ke langkah berikutnya', () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
  });

  it('dari skala di antara langkah (mis. hasil "pas lebar") menuju langkah terdekat di arah itu', () => {
    expect(stepZoom(0.62, 1)).toBe(0.75);
    expect(stepZoom(0.62, -1)).toBe(0.5);
  });

  it('berhenti di batas', () => {
    expect(stepZoom(MAX_ZOOM, 1)).toBe(MAX_ZOOM);
    expect(stepZoom(MIN_ZOOM, -1)).toBe(MIN_ZOOM);
    expect(stepZoom(0.1, -1)).toBe(MIN_ZOOM);
  });
});

describe('fitScale', () => {
  it('mengecil bila area lebih sempit, tidak membesar bila lebih lebar', () => {
    expect(fitScale(400, 800)).toBe(0.5);
    expect(fitScale(1600, 800)).toBe(1);
  });
  it('area belum terukur (0) dianggap 100%', () => {
    expect(fitScale(0, 800)).toBe(1);
  });
  it('tidak lebih kecil dari 10%', () => {
    expect(fitScale(10, 800)).toBe(0.1);
  });
});

describe('parseZoom', () => {
  it('menerima "fit", angka, dan teks angka; menjepit ke rentang', () => {
    expect(parseZoom('fit')).toBe('fit');
    expect(parseZoom('1.5')).toBe(1.5);
    expect(parseZoom(2)).toBe(2);
    expect(parseZoom(99)).toBe(MAX_ZOOM);
    expect(parseZoom(0.01)).toBe(MIN_ZOOM);
  });
  it('menolak nilai lain', () => {
    for (const v of ['', 'abc', 0, -1, NaN, null, undefined, {}]) expect(parseZoom(v)).toBeUndefined();
  });
});
