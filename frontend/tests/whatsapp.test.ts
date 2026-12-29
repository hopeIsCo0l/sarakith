import { describe, expect, it } from 'vitest';
import { WHATSAPP_LINK } from '@/lib/constants';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';
import { productQuoteLink, serviceEnquiryLink } from '@/lib/whatsapp';

const messageOf = (link: string) => new URL(link).searchParams.get('text');

describe('WhatsApp enquiry links', () => {
  it('opens a readable quote request for a product', () => {
    const link = productQuoteLink({ name: 'Panel 550W & mount', sku: 'JK-550' });
    expect(link.startsWith(WHATSAPP_LINK)).toBe(true);
    expect(messageOf(link)).toBe(
      'Hello Sara Power Solution plc, I would like a quote for: Panel 550W & mount (SKU: JK-550). Is it available?'
    );
  });

  it('leaves the SKU out when a product has none', () => {
    expect(messageOf(productQuoteLink({ name: 'Panel' }))).not.toContain('SKU');
  });

  it('names the service in a consultation request', () => {
    expect(messageOf(serviceEnquiryLink({ title: 'Water pumping' }))).toContain('Water pumping');
  });

  it('defaults the contact button to the published number', () => {
    expect(DEFAULT_SITE_SETTINGS.contact_whatsapp.url).toBe(WHATSAPP_LINK);
  });
});
