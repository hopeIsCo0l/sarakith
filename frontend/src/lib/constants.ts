export const SITE_NAME = 'Sara Solar';
export const HOME_SEO_TITLE = 'Sara Solar | Solar Panels, Inverters & Batteries in Ethiopia';
export const HOME_SEO_DESCRIPTION = 'Sara Solar by Sara Power Solution PLC supplies solar panels, hybrid inverters, lithium batteries and solar installation services in Addis Ababa, Ethiopia.';
export const COMPANY_NAME = 'Sara Power Solution plc';
export const COMPANY_SHORT_NAME = 'Sara Power Solution';
export const BRAND_TAGLINE = 'Empowering Energy Excellence — Premium Solar Power Systems & Solutions';
export const HERO_HEADER = 'ADVANCED SOLAR ENERGY EQUIPMENT';
export const SHORT_ABOUT_US = 'Sara Power Solution plc is a premier supplier based in Addis Ababa, Ethiopia, specializing in high-efficiency solar panels, hybrid inverters, and deep-cycle solar batteries.';

export const PRIMARY_EMAIL = 'info@sarasolars.com';
export const OFFICIAL_EMAIL = PRIMARY_EMAIL;
export const PRIMARY_PHONE = '+251 91 080 9090';
export const WHATSAPP_NUMBER = '251910809090';
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP_NUMBER}`;

/** Builds a tap-to-call link from a phone number written for display. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

/** Removes spaces from a stored WhatsApp link, which wa.me does not accept in a number. */
export function whatsappHref(url: string): string {
  return url.replace(/\s+/g, '');
}

/**
 * Canonical public origin. NEXT_PUBLIC_SITE_URL overrides this at build time
 * (useful for preview deployments); the constant keeps canonical tags, the
 * sitemap and the robots.txt correct when the variable is not set.
 */
export const CANONICAL_SITE_URL = 'https://sarasolars.com';

export const PHYSICAL_ADDRESS = 'Addis Ababa, Bole Road, Dhabi Building, 4th Floor, Office 422';
export const GOOGLE_MAPS_LINK = 'https://maps.app.goo.gl/CFdZ3HqwP3SCszAd7';
export const GOOGLE_MAPS_EMBED = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3940.5404505055246!2d38.7845!3d9.0042!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zOcKwMDAnMTU4Ik4gMzjCsDQ3JzA0LjIiRQ!5e0!3m2!1sen!2set!4v1700000000000!5m2!1sen!2set';

export const BUSINESS_HOURS = 'Mon - Sat: 8:30 AM - 6:00 PM';

export const SEARCH_KEYWORDS = [
  'Solar Panels',
  'Hybrid Inverters',
  'LiFePO4 Lithium Battery',
  'Solar Energy Addis Ababa',
  'Sara Power Solution',
  'Solar Water Pumping',
  'Solar Irrigation Ethiopia',
];
