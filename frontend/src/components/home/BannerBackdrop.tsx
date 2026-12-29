'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useTheme } from '@/context/ThemeContext';

/** The banner photos managed in the admin panel, fading from one to the next. */
export const BannerBackdrop: React.FC = () => {
  const { getSettingUrl } = useSiteSettings();
  const { resolvedTheme } = useTheme();
  const [index, setIndex] = useState(0);

  const urls = useMemo(
    () =>
      [1, 2, 3, 4]
        .map((n) => getSettingUrl(`hero_banner_${resolvedTheme}_${n}`, n === 1 ? '/cinematic_hero.webp' : ''))
        .filter((url) => url && url.trim() !== ''),
    [resolvedTheme, getSettingUrl]
  );

  useEffect(() => {
    if (urls.length < 2) return;
    const timer = setInterval(() => setIndex((i) => i + 1), 8000);
    return () => clearInterval(timer);
  }, [urls.length]);

  return (
    <div className="absolute inset-0" aria-hidden="true">
      {urls.map((url, i) => (
        <Image
          key={url}
          src={url}
          alt=""
          fill
          sizes="100vw"
          className={`object-cover transition-opacity duration-1000 ${i === index % urls.length ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
    </div>
  );
};
