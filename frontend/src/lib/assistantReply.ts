import { ParsedLoad, TYPICAL_LOAD_HOURS } from './loadParser';
import { calculateSolarSizing } from './solarCalculator';

export const APPLIANCE_HINTS = 'e.g. fridge 150W, TV 80W, lights 10x10W, laptop 60W, pump 500W';

/** Formats the assistant's sizing answer from the same engine as the calculator page. */
export function buildRecommendation(load: ParsedLoad, intent: string): string {
  const sizing = calculateSolarSizing(load.totalWatts, load.dailyWattHours);
  const lines: string[] = [];

  if (load.kind === 'list') {
    lines.push('Here is what I counted:', '');
    load.items.forEach(({ name, quantity, wattage, isTypicalWattage }) => {
      const sum = quantity > 1 ? `${quantity} × ${wattage} W = ${quantity * wattage} W` : `${wattage} W`;
      lines.push(`• ${name}: ${sum}${isTypicalWattage ? ' (typical)' : ''}`);
    });
    lines.push('');
  }
  if (load.unresolved.length > 0) {
    lines.push(`Not counted: ${load.unresolved.join(', ')}. To include it, send the full list again with its wattage.`, '');
  }

  const dailyKWh = Number((load.dailyWattHours / 1000).toFixed(1));
  const basis = load.kind === 'list' ? 'typical daily hours' : `about ${TYPICAL_LOAD_HOURS} hours of use a day`;
  lines.push(
    `Total: **${load.totalWatts} W**, about ${dailyKWh} kWh a day (assuming ${basis}).`,
    '',
    `• Inverter: **${sizing.recommendedInverterKW} kW** pure sine / hybrid`,
    `• Battery: **${sizing.recommendedBatteryKWh} kWh** LiFePO4 for 12 hours of backup`,
    `• Solar: **${sizing.recommendedPanelCount550W} × 550 W panels** (${sizing.recommendedSolarArrayWp} W)`,
    '',
    intent.includes('business') || intent.includes('commercial')
      ? 'This is a planning estimate. For a commercial setup we recommend a site visit.'
      : 'This is a planning estimate. Motors such as pumps and air conditioners draw more when starting, so an engineer should confirm the inverter.',
    '',
    'You can adjust hours and quantities in the full calculator, or chat with an engineer on WhatsApp.'
  );
  return lines.join('\n');
}
