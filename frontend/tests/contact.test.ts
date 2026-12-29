import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_EMAIL,
  PHYSICAL_ADDRESS,
  PRIMARY_PHONE,
  WHATSAPP_LINK,
  WHATSAPP_NUMBER,
  telHref,
} from '@/lib/constants';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';

describe('contact details', () => {
  it('builds a dialable link from a formatted number', () => {
    expect(telHref('+251 91 080 9090')).toBe('tel:+251910809090');
    expect(telHref('091-080-9090')).toBe('tel:0910809090');
  });

  it('uses the same number for calls and WhatsApp', () => {
    expect(telHref(PRIMARY_PHONE)).toBe(`tel:+${WHATSAPP_NUMBER}`);
  });

  it('keeps the default site settings in line with the published details', () => {
    expect(DEFAULT_SITE_SETTINGS.contact_phone_primary.url).toBe(PRIMARY_PHONE);
    expect(DEFAULT_SITE_SETTINGS.contact_whatsapp.url).toBe(WHATSAPP_LINK);
    expect(DEFAULT_SITE_SETTINGS.contact_email.url).toBe(OFFICIAL_EMAIL);
    expect(DEFAULT_SITE_SETTINGS.contact_address.url).toBe(PHYSICAL_ADDRESS);
  });

  it('does not link to unconfirmed social accounts by default', () => {
    for (const key of ['social_telegram', 'social_instagram', 'social_tiktok', 'social_linkedin']) {
      expect(DEFAULT_SITE_SETTINGS[key].url).toBe('');
    }
  });
});
