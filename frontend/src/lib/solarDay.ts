/**
 * The simplified day behind the homepage 3D scene. It illustrates how panels
 * and a battery share the work. It is not a sizing model: real sizing lives in
 * solarCalculator.ts.
 */

export const DAY_START = 5;
export const DAY_END = 23;
const SUNRISE = 6;
const SUNSET = 18;

/** Interpolates over [hour, value] points sorted by hour. */
function interpolate(points: ReadonlyArray<readonly [number, number]>, hour: number): number {
  if (hour <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [h1, v1] = points[i];
    if (hour <= h1) {
      const [h0, v0] = points[i - 1];
      return v0 + ((v1 - v0) * (hour - h0)) / (h1 - h0);
    }
  }
  return points[points.length - 1][1];
}

/** Sun position on its arc: 0 at sunrise, PI at sunset. */
export function sunAngle(hour: number): number {
  return ((hour - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI;
}

/** Panel output from 0 to 1. */
export function panelOutput(hour: number): number {
  if (hour <= SUNRISE || hour >= SUNSET) return 0;
  return Math.pow(Math.sin(sunAngle(hour)), 0.8);
}

/** Battery charge in percent. */
export function batteryLevel(hour: number): number {
  return Math.round(
    interpolate([[5, 40], [7, 36], [14, 100], [17, 100], [23, 62]], hour)
  );
}

export interface PowerStatus {
  title: string;
  detail: string;
}

export function powerStatus(hour: number): PowerStatus {
  const output = panelOutput(hour);
  if (output < 0.3) {
    return output > 0
      ? { title: 'Panels and battery share the load', detail: 'The sun is low, so the battery helps out.' }
      : { title: 'Running on battery', detail: 'The energy stored by day powers the house.' };
  }
  return batteryLevel(hour) >= 100
    ? { title: 'Running on solar', detail: 'The battery is full and ready for the evening.' }
    : { title: 'Running on solar', detail: 'Spare energy is charging the battery.' };
}

export function formatHour(hour: number): string {
  const totalMinutes = Math.round(hour * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h % 24 < 12 ? 'AM' : 'PM'}`;
}

type Rgb = readonly [number, number, number];

const hex = (value: string): Rgb => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
];

/** Sky colours by hour: the side behind the text, then the side behind the house. */
const SKY: ReadonlyArray<readonly [number, Rgb, Rgb]> = [
  [5, hex('#0b1533'), hex('#26305e')],
  [6.3, hex('#2f3a72'), hex('#e08d68')],
  [8, hex('#27609f'), hex('#a9cfe8')],
  [12, hex('#1f62a8'), hex('#8fc6ea')],
  [16, hex('#28609c'), hex('#c9d6d6')],
  [17.7, hex('#3d3468'), hex('#ee8450')],
  [19.2, hex('#141c44'), hex('#5b3d63')],
  [21, hex('#080e26'), hex('#1b2a58')],
];

const mix = (a: Rgb, b: Rgb, t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`;

export function skyColors(hour: number): { near: string; far: string } {
  let i = 1;
  while (i < SKY.length - 1 && hour > SKY[i][0]) i++;
  const [h0, near0, far0] = SKY[i - 1];
  const [h1, near1, far1] = SKY[i];
  const t = Math.min(1, Math.max(0, (hour - h0) / (h1 - h0)));
  return { near: mix(near0, near1, t), far: mix(far0, far1, t) };
}
