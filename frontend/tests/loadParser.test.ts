import { describe, expect, it } from 'vitest';
import { parseLoad } from '@/lib/loadParser';
import { APPLIANCE_HINTS, buildRecommendation } from '@/lib/assistantReply';

const watts = (text: string) => parseLoad(text)?.totalWatts ?? null;

describe('parseLoad with appliance lists', () => {
  it("totals the assistant's own example list at 890 W", () => {
    const load = parseLoad('fridge 150W, TV 80W, lights 10x10W, laptop 60W, pump 500W')!;
    expect(load.kind).toBe('list');
    expect(load.totalWatts).toBe(890);
    expect(load.items.map((i) => [i.name, i.quantity, i.wattage])).toEqual([
      ['Fridge', 1, 150],
      ['TV', 1, 80],
      ['Lights', 10, 10],
      ['Laptop', 1, 60],
      ['Pump', 1, 500],
    ]);
    // Preset hours: 150*12 + 80*6 + 100*6 + 60*8 + 500*2
    expect(load.dailyWattHours).toBe(4360);
    expect(watts(APPLIANCE_HINTS)).toBe(890);
  });

  it.each([
    ['fridge 150W and TV 80W', 230],
    ['fridge 150W TV 80W pump 500W', 730],
    ['150W fridge 80W TV', 230],
    ['fridge 150w\ntv 80w\nfans 2 x 60w', 350],
    ['fridge: 150 watts; TV - 80 watts', 230],
    ['fridge 150, TV 80, lights 10x10', 330],
    ['fridge 0.15kW + pump 1.5 kW', 1650],
    ['pump 1,500W, fridge 150W', 1650],
    ['Hi, I have a fridge 150W, a TV 80W', 230],
    ['fridge 150W, TV 80W, total 230W', 230],
    ['TV and decoder 100W, fan 60W', 160],
    ['sewing machine 200W, fridge 150W', 350],
    ['TV (43 inch, 80W), 220V fridge 150W', 230],
  ])('%s', (text, expected) => expect(watts(text)).toBe(expected));

  it.each([
    ['10x10W', 100],
    ['lights 10 × 10W', 100],
    ['lights 10W x 10', 100],
    ['lights 10W x10', 100],
    ['lights 10Wx10', 100],
    ['10 lights 10W', 100],
    ['10 lights at 10W each', 100],
    ['lights (10 x 10W)', 100],
    ['ten lights 10W', 100],
    ['2x fan 60W', 120],
    ['fan 60W x 2', 120],
    ['fans x2 60W', 120],
    ['2 fans 60W 3 lights 10W', 150],
    ['fan 60W x2 light 10W x3', 150],
    ['10 lights 100W total', 100],
    ['light 10 watt 10 pcs', 100],
    ['lights: 10 pcs x 10W', 100],
    ['2 PCs 100W', 200],
    ['microwave 1200W 30 min', 1200],
  ])('quantity: %s', (text, expected) => expect(watts(text)).toBe(expected));

  it("uses the calculator's typical wattage when none is given", () => {
    const load = parseLoad('fridge, 2 TVs and 10 lights')!;
    expect(load.totalWatts).toBe(150 + 200 + 100);
    expect(load.items.every((i) => i.isTypicalWattage)).toBe(true);
    expect(watts('2 tvs 3 fans')).toBe(380);
    expect(watts('fridge and TV 80W')).toBe(230);
    expect(watts('2 HP pump')).toBe(1500);
  });

  it('uses stated hours instead of the preset', () => {
    expect(parseLoad('fan 60W for 5 hours, TV 100W 3h/day')!.dailyWattHours).toBe(600);
    expect(parseLoad('fan 60W, 5 hours, TV 100W')!.dailyWattHours).toBe(900);
  });

  it('reports what it could not count', () => {
    const load = parseLoad('fridge 150W, welder, 3 kW inverter')!;
    expect(load.totalWatts).toBe(150);
    expect(load.unresolved).toEqual(['welder', '3 kw inverter']);
  });
});

describe('parseLoad with totals', () => {
  it.each([
    ['1500W', 1500],
    ['2.5 kW', 2500],
    ['2,500 W', 2500],
    ['1500', 1500],
    ['3', 3000],
    ['~1 kW home', 1000],
    ['~2–3 kW', 3000],
    ['~5 kW+', 5000],
    ['my total load is about 890W', 890],
  ])('%s', (text, expected) => {
    const load = parseLoad(text)!;
    expect(load.kind).toBe('total');
    expect(load.totalWatts).toBe(expected);
  });

  it.each(['', 'Home solar system', 'I know my watts', 'Help me list appliances', 'Not sure yet', '0W', '5 kWh'])(
    'finds no load in "%s"',
    (text) => expect(parseLoad(text)).toBeNull()
  );
});

describe('buildRecommendation', () => {
  it("sizes the example list with the calculator's results and shows every item", () => {
    const reply = buildRecommendation(parseLoad(APPLIANCE_HINTS)!, 'home solar system');
    expect(reply).toContain('Total: **890 W**');
    expect(reply).toContain('10 × 10 W = 100 W');
    expect(reply).toContain('**1.5 kW**');
    expect(reply).toContain('**5.12 kWh**');
    expect(reply).toContain('**2 × 550 W panels**');
  });

  it('names anything left out of the total', () => {
    expect(buildRecommendation(parseLoad('fridge 150W, welder')!, '')).toContain('Not counted: welder');
  });
});
