import {
  ApplianceLoad,
  DEFAULT_CUSTOM_HOURS,
  PRESET_APPLIANCES,
  sumApplianceLoads,
} from './solarCalculator';

export interface ParsedLoadItem extends ApplianceLoad {
  name: string;
  /** True when no wattage was given and the calculator's typical figure was used. */
  isTypicalWattage: boolean;
}

export interface ParsedLoad {
  /** 'list' = individual appliances, 'total' = one overall figure such as "2.5 kW". */
  kind: 'list' | 'total';
  items: ParsedLoadItem[];
  totalWatts: number;
  dailyWattHours: number;
  /** Parts of the text that look like a load but could not be counted. */
  unresolved: string[];
}

/**
 * Hours per day assumed when only a total wattage is given. The calculator's default
 * household works out at 5 kWh/day from 510 W, which is just under 10 hours.
 */
export const TYPICAL_LOAD_HOURS = 10;

/** Words that identify the calculator's preset appliances, most specific first. */
const PRESET_KEYWORDS: [string, string][] = [
  ['ev_charger', 'ev(?:\\s+(?:wall\\s*box|charger))?|electric\\s+(?:vehicle|car)(?:\\s+charger)?|car\\s+charger'],
  ['air_conditioner', 'air\\s*-?con(?:ditioners?|ditioning|s)?|a\\/c|acs?'],
  ['washing_machine', 'washing\\s+machines?|washers?'],
  ['water_pump', '(?:water\\s+)?pumps?'],
  ['kettle', 'kettles?|water\\s+dispensers?'],
  ['microwave', 'microwaves?(?:\\s+ovens?)?|air\\s*fryers?'],
  ['fridge', 'fridges?|refrigerators?|freezers?'],
  ['tv', 'tvs?|televisions?|decoders?|satellite\\s+receivers?'],
  ['computer', 'laptops?|computers?|desktops?|pcs?|monitors?'],
  ['wifi_cctv', '(?:wi-?fi|wireless)(?:\\s+routers?)?|routers?|cctv(?:\\s+cameras?)?|(?:security\\s+)?cameras?'],
  ['fan', 'fans?'],
  ['lights', 'light\\s*bulbs?|lights?|lamps?|bulbs?|lighting|leds?(?!\\s+(?:tvs?|televisions?|monitors?))'],
];
const PRESET_RE = new RegExp(
  PRESET_KEYWORDS.map(([, words]) => `\\b(${words})\\b`).join('|'),
  'g'
);

/** Horsepower the preset wattage refers to, so "2 HP pump" scales from the 1 HP preset. */
const PRESET_HP: Record<string, number> = { water_pump: 1, air_conditioner: 1.5 };

const NUMBER_WORDS = [
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
];

const NUM = '\\d+(?:\\.\\d+)?';
const WATTS = `(${NUM})\\s*(kw|kilowatts?|w|watts?)(?![a-z]|(?<=w)\\s*h\\b)`;
const WATTS_RE = new RegExp(WATTS);
const TOTAL_WORD_RE = /\b(?:total|altogether|combined|overall|sum)\b/;

/** Words that carry no appliance name, so "my total load is about 890W" reads as a total. */
const FILLER = new Set(
  ('a about all altogether am an and app approx approximately are around at basic be combined continuous ' +
    'could each every everything for few from get got guess half have hello hey hi home house i id if im in is ' +
    'it its just kind larger like list load max maximum maybe me my need of office ok on or our overall ' +
    'peak per please power probably range roughly run running s shop size small solar some something sum ' +
    'system than thanks that the then there think to total typical under up use used using usage want we ' +
    'with yes would').split(' ')
);

function findPresets(text: string) {
  return [...text.matchAll(PRESET_RE)].map((m) => ({
    preset: PRESET_APPLIANCES.find(
      (p) => p.id === PRESET_KEYWORDS[m.slice(1).findIndex((g) => g !== undefined)][0]
    )!,
    end: m.index + m[0].length,
  }));
}

function normalise(text: string): string {
  let t = text.toLowerCase().replace(/[×✕]/g, 'x').replace(/(\d)\s*\*\s*(?=\d)/g, '$1x');
  // "10 pcs" is a quantity, except in "2 PCs 100W" where it means computers.
  t = t.replace(/(\d+)\s*(?:pieces?|units?|pcs?(?=\s*(?:x|of)\b))/g, '$1');
  t = t.replace(/(\d\s*w(?:atts?)?\s*x?\s*\d+)\s*pcs?\b/g, '$1');
  t = t.replace(new RegExp(`(${NUM})\\s*min(?:ute)?s?\\b`, 'g'), (_, m) => `${Number((m / 60).toFixed(2))} hours`);
  t = t.replace(/(\d\s*k?w?)\s*x\s*(?=\d)/g, '$1 x '); // 10wx10 -> 10w x 10
  t = t.replace(/(\d)x\b/g, '$1 x').replace(/\bx(\d)/g, 'x $1'); // 2x, x2
  t = t.replace(/(\d),(?=\d{3}(?!\d))/g, '$1'); // 1,500 -> 1500
  t = t.replace(/\(([^)]*)\)/g, (_, inner) => ` ${inner.replace(/[,;]/g, ' ')} `);
  t = t.replace(/\b24\s*\/\s*7\b/g, '24 hours');
  t = t.replace(/['’]/g, '');
  // For a range such as "2-3 kW", size for the upper end.
  t = t.replace(
    new RegExp(`(${NUM})\\s*(?:kw|w)?\\s*(?:-|–|—|to)\\s*(?=${WATTS})`, 'g'),
    (all, low, high) => (Number(high) > Number(low) && Number(high) <= Number(low) * 5 ? '' : all)
  );
  NUMBER_WORDS.forEach((word, i) => {
    t = t.replace(new RegExp(`\\b${word}\\b`, 'g'), String(i + 1));
  });
  return t;
}

/** Splits one segment that names several wattages without separators. */
function splitByWatts(segment: string): string[] {
  const lead = new RegExp(`(?:\\d+\\s*x?\\s*)?${WATTS}`, 'g');
  const matches = [...segment.matchAll(lead)];
  if (matches.length < 2) return [segment];
  if (!segment.slice(0, matches[0].index).trim()) {
    // "150w fridge 80w tv": each part starts at its wattage.
    return matches.map((m, i) => segment.slice(m.index, matches[i + 1]?.index));
  }
  // "fridge 150w tv 80w x2": each part ends after its wattage and any quantity or hours.
  const part = new RegExp(
    `.*?${WATTS}(?:\\s*(?:each|x\\s*\\d+\\b(?!\\s*x)|(?:for\\s+)?${NUM}\\s*(?:hours?|hrs?|h)\\b(?:\\s*(?:\\/|per|a)\\s*day)?))*`,
    'g'
  );
  let end = 0;
  const parts = [...segment.matchAll(part)].map((m) => {
    end = m.index + m[0].length;
    return m[0];
  });
  return [...parts, segment.slice(end)];
}

/** Splits "fridge and tv 80w" or "2 tvs 3 fans" into one part per known appliance. */
function splitByPreset(segment: string): string[] {
  const found = findPresets(segment);
  const parts: string[] = [];
  let start = 0;
  found.forEach((f, i) => {
    const next = found[i + 1];
    if (next && next.preset.id !== f.preset.id) {
      parts.push(segment.slice(start, f.end));
      start = f.end;
    }
  });
  return [...parts, segment.slice(start)];
}

function splitSegments(text: string): string[] {
  return text
    .split(/[,;\n•]+|\.(?!\d)/)
    .flatMap((part) => {
      // "tv and decoder 100w" is one load; "tv 80w and fan 60w" is two.
      const pieces = part.split(/\s+(?:and|plus)\s+|\s*[&+]\s*/);
      const joined: string[] = [];
      pieces.forEach((piece) => {
        const prev = joined[joined.length - 1];
        const keepTogether =
          prev !== undefined && !WATTS_RE.test(prev) && WATTS_RE.test(piece);
        if (keepTogether) joined[joined.length - 1] = `${prev} and ${piece}`;
        else joined.push(piece);
      });
      return joined;
    })
    .flatMap(splitByWatts)
    .flatMap(splitByPreset)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Reads a typed load description: a total ("2.5 kW") or a list of appliances in the
 * usual ways people write them ("lights 10x10W, 2 fans 60W each, TV"). Returns null
 * when the text contains no load.
 */
export function parseLoad(text: string): ParsedLoad | null {
  const bare = text.trim().replace(/,(?=\d{3}\b)/g, '').match(new RegExp(`^${NUM}$`));
  if (bare) {
    const n = parseFloat(bare[0]);
    return toTotal(n < 50 ? n * 1000 : n, []);
  }

  const items: (ParsedLoadItem & { nameless: boolean })[] = [];
  const unresolved: string[] = [];
  let statedTotal: number | null = null;

  for (const segment of splitSegments(normalise(text))) {
    let rest = segment;
    const take = (re: RegExp): RegExpMatchArray | null => {
      const m = rest.match(re);
      if (m) rest = rest.replace(m[0], ' ');
      return m;
    };

    const hoursMatch = take(
      new RegExp(`(?:for\\s+)?(${NUM})\\s*(?:hours?|hrs?|h)\\b(?:\\s*(?:\\/|per|a)\\s*day)?`)
    );
    const statedHours = hoursMatch ? Math.min(24, parseFloat(hoursMatch[1])) : null;
    const energyOnly = take(new RegExp(`${NUM}\\s*(?:kwh|wh|kva|va)\\b`));
    const hpMatch = take(new RegExp(`(${NUM})\\s*(?:hp|horse\\s*power)\\b`));
    // Sizes and ratings that are not a load: 43 inch, 200 L, 12000 BTU, 220 V, 5 A.
    rest = rest.replace(
      new RegExp(`${NUM}\\s*-?\\s*(?:["”]|(?:inch(?:es)?|litres?|liters?|l|btu|volts?|v|amps?|ah|a|k)\\b)`, 'g'),
      ' '
    );

    const preset = findPresets(rest)[0]?.preset;
    const watts = rest.match(WATTS_RE);
    let unitWatts = watts ? parseFloat(watts[1]) * (watts[2].startsWith('k') ? 1000 : 1) : null;

    // Quantity: "10x10w", "10w x 10", "2 fans", "fans x2", "lights 10 10w".
    let quantity: number | null = null;
    if (watts) {
      const before = rest.slice(0, watts.index);
      const after = rest.slice(watts.index! + watts[0].length);
      const match =
        before.match(/\b(\d+)\s*(?:x|@|at)?\s*$/) ??
        after.match(/^\s*(?:each\s*)?x?\s*(\d+)\b/) ??
        before.match(/\b(\d+)\b/) ??
        after.match(/\b(\d+)\b/);
      if (match) quantity = parseInt(match[1], 10);
      rest = `${before} ${after}`;
    } else if (preset) {
      const pair = rest.match(new RegExp(`\\b(\\d+)\\s*x\\s*(${NUM})`));
      const single = rest.match(/\b(x\s*)?(\d+)\b\s*(x\b)?/);
      if (pair) {
        quantity = parseInt(pair[1], 10);
        unitWatts = parseFloat(pair[2]);
      } else if (single) {
        const n = parseInt(single[2], 10);
        const trailing = !/[a-z]/.test(rest.slice(single.index! + single[0].length));
        // "fridge 150" is a wattage; "30 fans", "lights 10" and "fans x2" are quantities.
        if (trailing && n >= 25 && !single[1] && !single[3]) unitWatts = n;
        else quantity = n;
      }
    }

    const words = rest.match(/[a-z]+(?:[/-][a-z]+)*/g) ?? [];
    const named = words.some((w) => w !== 'x' && !FILLER.has(w));
    const isTotal = TOTAL_WORD_RE.test(rest);

    if (unitWatts === null && !preset) {
      const last = items[items.length - 1];
      if (statedHours !== null && !named && last) last.hours = statedHours;
      else if (named || energyOnly || /\d/.test(segment)) unresolved.push(segment);
      continue;
    }
    // Generating equipment is not something the system has to power.
    if (!preset && /\b(?:panels?|batter(?:y|ies)|inverters?)\b/.test(rest)) {
      unresolved.push(segment);
      continue;
    }

    const isTypicalWattage = unitWatts === null;
    if (unitWatts === null) {
      const ratedHp = PRESET_HP[preset!.id];
      unitWatts =
        hpMatch && ratedHp
          ? Math.round((preset!.wattage * parseFloat(hpMatch[1])) / ratedHp)
          : preset!.wattage;
    }
    if (isTotal) quantity = 1;
    if (isTotal && !named) {
      statedTotal = unitWatts;
      continue;
    }
    if (unitWatts <= 0 || quantity === 0) continue;

    const label = words
      .filter((w) => w !== 'x' && !FILLER.has(w))
      .join(' ')
      .replace(/\b(tv|ac|pc|ev|led|cctv)(s?)\b/g, (_, abbr, plural) => abbr.toUpperCase() + plural);
    items.push({
      name: label ? label[0].toUpperCase() + label.slice(1) : 'Other load',
      wattage: unitWatts,
      quantity: quantity ?? 1,
      hours: statedHours ?? preset?.defaultHours ?? DEFAULT_CUSTOM_HOURS,
      isTypicalWattage,
      nameless: !named,
    });
  }

  if (items.length === 0) return statedTotal ? toTotal(statedTotal, unresolved) : null;
  if (items.length === 1 && items[0].nameless) {
    return toTotal(items[0].wattage * items[0].quantity, unresolved);
  }

  const { peakWatts, dailyWattHours } = sumApplianceLoads(items);
  return {
    kind: 'list',
    items: items.map(({ nameless: _nameless, ...item }) => item),
    totalWatts: peakWatts,
    dailyWattHours,
    unresolved,
  };
}

function toTotal(watts: number, unresolved: string[]): ParsedLoad | null {
  if (!(watts > 0)) return null;
  const totalWatts = Math.round(watts);
  return {
    kind: 'total',
    items: [],
    totalWatts,
    dailyWattHours: totalWatts * TYPICAL_LOAD_HOURS,
    unresolved,
  };
}
