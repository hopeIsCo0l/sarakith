import { COMPANY_NAME, WHATSAPP_LINK } from '@/lib/constants';
import type { Product, Service } from '@/lib/types';

function whatsappLink(message: string): string {
  return `${WHATSAPP_LINK}?text=${encodeURIComponent(message)}`;
}

/** WhatsApp link that opens with a quote request for one product. */
export function productQuoteLink(product: Pick<Product, 'name' | 'sku'>): string {
  const sku = product.sku ? ` (SKU: ${product.sku})` : '';
  return whatsappLink(
    `Hello ${COMPANY_NAME}, I would like a quote for: ${product.name}${sku}. Is it available?`
  );
}

/** WhatsApp link that opens with a consultation request for one service. */
export function serviceEnquiryLink(service: Pick<Service, 'title'>): string {
  return whatsappLink(
    `Hello ${COMPANY_NAME}, I would like to talk to an engineer about: ${service.title}.`
  );
}
