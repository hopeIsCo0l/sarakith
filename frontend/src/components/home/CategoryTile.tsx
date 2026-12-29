'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { Category } from '@/lib/types';
import { displayName } from '@/lib/displayName';

interface CategoryTileProps {
  category: Category;
  large?: boolean;
}

/** Catalog tile that leans toward the pointer, with the photo set behind its frame. */
export const CategoryTile: React.FC<CategoryTileProps> = ({ category, large = false }) => {
  const name = displayName(category.name);

  const handleMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--px', ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
    e.currentTarget.style.setProperty('--py', ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
  };
  const handleLeave = (e: React.PointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.removeProperty('--px');
    e.currentTarget.style.removeProperty('--py');
  };

  return (
    <Link
      href={`/catalog?category=${category.slug}`}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`tilt group ${large ? 'sm:col-span-2 lg:row-span-2' : ''}`}
    >
      <span className="tilt__card">
        <span className={`tilt__photo ${large ? 'min-h-[260px] sm:min-h-[340px]' : 'min-h-[220px]'}`}>
          {category.image_url && (
            <Image
              src={category.image_url}
              alt=""
              fill
              sizes={large ? '(max-width: 1024px) 100vw, 66vw' : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'}
              className="object-cover"
            />
          )}
        </span>
        <span className="tilt__label">
          <span className={`font-display font-bold leading-tight ${large ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>{name}</span>
          <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
};
