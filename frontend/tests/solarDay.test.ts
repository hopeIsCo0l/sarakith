import { describe, expect, it } from 'vitest';
import { DAY_END, DAY_START, batteryLevel, formatHour, panelOutput, powerStatus, skyColors } from '@/lib/solarDay';
import { displayName } from '@/lib/displayName';

describe('solar day', () => {
  it('produces nothing outside daylight and peaks at noon', () => {
    expect(panelOutput(DAY_START)).toBe(0);
    expect(panelOutput(DAY_END)).toBe(0);
    expect(panelOutput(12)).toBeCloseTo(1);
  });

  it('charges the battery by day and drains it at night', () => {
    expect(batteryLevel(13)).toBeGreaterThan(batteryLevel(8));
    expect(batteryLevel(22)).toBeLessThan(batteryLevel(17));
  });

  it('says what is powering the house', () => {
    expect(powerStatus(10).detail).toMatch(/charging/);
    expect(powerStatus(15).detail).toMatch(/full/);
    expect(powerStatus(17.8).title).toMatch(/share/);
    expect(powerStatus(21).title).toBe('Running on battery');
  });

  it('formats times', () => {
    expect(formatHour(12)).toBe('12:00 PM');
    expect(formatHour(6.25)).toBe('6:15 AM');
    expect(formatHour(18.999)).toBe('7:00 PM');
  });

  it('gives a valid sky colour through the whole day', () => {
    for (let h = DAY_START; h <= DAY_END; h += 0.25) {
      const { near, far } = skyColors(h);
      expect(near).toMatch(/^rgb\(\d+ \d+ \d+\)$/);
      expect(far).toMatch(/^rgb\(\d+ \d+ \d+\)$/);
    }
  });
});

describe('displayName', () => {
  it('fixes the misspelled names and keeps the rest', () => {
    expect(displayName('solar invertor')).toBe('Solar inverter');
    expect(displayName('Solar Charge controler ')).toBe('Solar Charge controller');
    expect(displayName('30w Monocrystiline panel')).toBe('30w Monocrystalline panel');
    expect(displayName('Solar Panels')).toBe('Solar Panels');
  });
});
