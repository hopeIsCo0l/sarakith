'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Eye, Phone, ArrowRight, Terminal } from 'lucide-react';
import { Product } from '@/lib/types';
import { displayName } from '@/lib/displayName';
import { productQuoteLink } from '@/lib/whatsapp';

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onQuickView }) => {
  const [isHovered, setIsHovered] = useState(false);
  const productName = displayName(product.name);

  const primaryImage = product.images.find((img) => img.is_primary)?.url || product.images[0]?.url || 'https://images.unsplash.com/photo-1509391366360-2e959784a276';
  const secondaryImage = product.images.find((img) => !img.is_primary)?.url || primaryImage;

  const stockBadgeStyles = {
    in_stock: 'border-emerald-500/30 text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 shadow-sm',
    low_stock: 'border-amber-500/30 text-amber-500 dark:text-amber-400 bg-amber-500/10 shadow-sm',
    preorder: 'border-purple-500/30 text-purple-500 dark:text-purple-400 bg-purple-500/10 shadow-sm',
    sold_out: 'border-red-500/30 text-red-500 dark:text-red-400 bg-red-500/10 shadow-sm',
  };

  const stockLabels = {
    in_stock: 'In stock',
    low_stock: 'Low stock',
    preorder: 'Pre-order',
    sold_out: 'Sold out',
  };

  return (
    <div
      className="group relative flex flex-col tech-panel overflow-hidden"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Scanline overlay on hover */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(111,15,16,0.05)_1px,transparent_1px)] bg-[size:100%_4px] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-20 mix-blend-overlay"></div>

      {/* Image Display */}
      <div className="relative aspect-[4/3] w-full bg-white/80 overflow-hidden border-b border-sara-red/20 p-4">
        {/* Corner Brackets */}
        <div className="absolute top-2 left-2 w-4 h-4 border-t border-l border-sara-red/50 z-10"></div>
        <div className="absolute top-2 right-2 w-4 h-4 border-t border-r border-sara-red/50 z-10"></div>
        <div className="absolute bottom-2 left-2 w-4 h-4 border-b border-l border-sara-red/50 z-10"></div>
        <div className="absolute bottom-2 right-2 w-4 h-4 border-b border-r border-sara-red/50 z-10"></div>

        <Image
          src={isHovered ? secondaryImage : primaryImage}
          alt={productName}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-contain p-8 filter transition-all duration-700 group-hover:scale-105 group-hover:brightness-110"
        />

        {/* Stock Status Overlay Badge */}
        <div className="absolute top-4 left-4 z-10">
          <span
            className={`px-2 py-1 text-xs font-mono font-bold tracking-widest uppercase border ${
              stockBadgeStyles[product.stock_status] || stockBadgeStyles.in_stock
            }`}
          >
            {stockLabels[product.stock_status]}
          </span>
        </div>

        {/* Hover Quick View Overlay Action */}
        <div className="absolute inset-0 bg-kith-bg/70 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-3 p-4 z-10">
          {onQuickView && (
            <button
              onClick={() => onQuickView(product)}
              className="flex-1 py-2 px-4 bg-sara-red/20 text-sara-red dark:text-red-300 border border-sara-red/60 hover:bg-sara-red hover:text-white text-xs font-mono font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors shadow-[0_0_15px_rgba(111,15,16,0.3)]"
            >
              <Eye className="w-3.5 h-3.5" />
              Quick view
            </button>
          )}

          <a
            href={productQuoteLink(product)}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center bg-sara-red/20 text-sara-red dark:text-red-400 border border-sara-red/50 hover:bg-sara-red hover:text-white transition-colors shadow-[0_0_15px_rgba(111,15,16,0.3)] rounded-sm"
            title={`Ask for a quote on WhatsApp: ${productName}`}
            aria-label={`Ask for a quote on WhatsApp: ${productName}`}
          >
            <Phone className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Product Details Section */}
      <div className="p-5 flex flex-col justify-between flex-1 bg-kith-subBg/40 relative z-10">
        <div>
          {/* Category & Details */}
          <div className="flex items-center justify-between text-xs font-mono font-bold tracking-superwide text-sara-red dark:text-red-400 uppercase mb-3">
            <span className="flex items-center gap-1.5"><Terminal className="w-3 h-3" /> {product.category ? displayName(product.category.name) : 'Solar equipment'}</span>
            {product.details?.brand && (
              <span className="truncate max-w-[120px] text-kith-muted">
                {product.details.brand}
              </span>
            )}
          </div>

          {/* Title */}
          <Link href={`/catalog/${product.slug}`}>
            <h3 className="text-sm font-black font-mono tracking-widest text-kith-bone line-clamp-2 group-hover:text-sara-red dark:group-hover:text-red-400 transition-colors uppercase">
              {productName}
            </h3>
          </Link>
        </div>

        <div className="mt-4 pt-4 border-t border-sara-red/20 space-y-3">
          <p className="text-xs font-bold text-kith-bone">Price on request</p>
          <div className="flex items-center justify-between gap-3">
            <a
              href={productQuoteLink(product)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ask for a quote on WhatsApp: ${productName}`}
              className="flex-1 min-h-[44px] px-3 bg-sara-red hover:bg-sara-redLight text-white text-xs font-bold whitespace-nowrap flex items-center justify-center gap-2 rounded-sm transition-colors"
            >
              <Phone className="w-3.5 h-3.5 lg:hidden 2xl:block" />
              Ask for a quote
            </a>

            <Link
              href={`/catalog/${product.slug}`}
              aria-label={`View details: ${productName}`}
              className="w-11 h-11 flex-shrink-0 bg-sara-red/10 border border-sara-red/30 flex items-center justify-center text-sara-red dark:text-red-400 group-hover:bg-sara-red group-hover:text-white group-hover:shadow-[0_0_10px_rgba(111,15,16,0.4)] transition-all"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
