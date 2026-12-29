'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import {
  DAY_END,
  DAY_START,
  batteryLevel,
  formatHour,
  powerStatus,
  skyColors,
} from '@/lib/solarDay';
import type { HotspotId, SolarSceneHandle } from '@/components/home/solarScene';

interface SolarDayHeroProps {
  links: Record<HotspotId, string>;
}

const HOTSPOTS: { id: HotspotId; label: string; side: 'left' | 'right' }[] = [
  { id: 'panels', label: 'Solar panels', side: 'left' },
  { id: 'inverter', label: 'Inverter', side: 'right' },
  { id: 'battery', label: 'Batteries', side: 'right' },
  { id: 'lantern', label: 'Lantern', side: 'left' },
];

const MORNING = 9.5;
const EVENING = 20;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Homepage hero: a small solar house in 3D. Visitors drag the sun through the
 * day to see the panels, inverter and battery work together, and each part
 * links to its catalog. The text and controls render on the server; the 3D code
 * loads afterwards, with a still picture in its place until then.
 */
export const SolarDayHero: React.FC<SolarDayHeroProps> = ({ links }) => {
  const { resolvedTheme } = useTheme();
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SolarSceneHandle | null>(null);
  const hotspotRefs = useRef<Partial<Record<HotspotId, HTMLAnchorElement | null>>>({});
  const tweenRef = useRef(0);
  const hourRef = useRef(MORNING);

  const [hour, setHourState] = useState(MORNING);
  // Until the visitor's theme is known, CSS picks the sky and the picture.
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);

  const setHour = useCallback((next: number) => {
    hourRef.current = next;
    setHourState(next);
    sceneRef.current?.setHour(next);
  }, []);

  const glideTo = useCallback(
    (target: number, duration: number) => {
      cancelAnimationFrame(tweenRef.current);
      if (prefersReducedMotion()) {
        setHour(target);
        return;
      }
      const from = hourRef.current;
      const begin = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - begin) / duration);
        setHour(from + (target - from) * (1 - Math.pow(1 - t, 3)));
        if (t < 1) tweenRef.current = requestAnimationFrame(step);
      };
      tweenRef.current = requestAnimationFrame(step);
    },
    [setHour]
  );

  // Light theme opens in the morning, dark theme in the evening.
  useEffect(() => {
    const target = document.documentElement.classList.contains('dark') ? EVENING : MORNING;
    if (sceneRef.current) glideTo(target, 1600);
    else setHour(target);
    setStarted(true);
    return () => cancelAnimationFrame(tweenRef.current);
  }, [resolvedTheme, glideTo, setHour]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;
    let cancelled = false;
    let visible = true;

    const updateRunning = () => sceneRef.current?.setRunning(visible && !document.hidden);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateRunning();
    });
    intersection.observe(section);
    document.addEventListener('visibilitychange', updateRunning);

    import('@/components/home/solarScene')
      .then(({ createSolarScene }) => {
        if (cancelled) return;
        sceneRef.current = createSolarScene({
          canvas,
          hour: hourRef.current,
          still: prefersReducedMotion(),
          onHotspots: (positions) => {
            HOTSPOTS.forEach(({ id }) => {
              const el = hotspotRefs.current[id];
              if (!el) return;
              el.style.left = `${positions[id].x}%`;
              el.style.top = `${positions[id].y}%`;
            });
          },
        });
        updateRunning();
        setReady(true);
      })
      .catch((error) => {
        // No WebGL: the still picture stays in place.
        console.warn('3D scene unavailable', error);
      });

    return () => {
      cancelled = true;
      intersection.disconnect();
      document.removeEventListener('visibilitychange', updateRunning);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const dragX = useRef<number | null>(null);
  const handlePointerDown = (e: React.PointerEvent) => {
    dragX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragX.current === null) return;
    sceneRef.current?.rotateBy((e.clientX - dragX.current) * 0.006);
    dragX.current = e.clientX;
  };
  const endDrag = () => {
    dragX.current = null;
  };

  const sky = skyColors(hour);
  const status = powerStatus(hour);
  const battery = batteryLevel(hour);
  const progress = (hour - DAY_START) / (DAY_END - DAY_START);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-heading"
      className="solar-hero"
      style={
        started
          ? ({ '--sky-near': sky.near, '--sky-far': sky.far } as React.CSSProperties)
          : undefined
      }
    >
      <div className="solar-hero__body">
        <div className="solar-hero__text">
          <p className="text-base sm:text-lg font-semibold text-white">Sara Solar Ethiopia</p>
          <h1 id="hero-heading" className="mt-3 text-[2.35rem] sm:text-5xl xl:text-6xl font-bold leading-[1.04] text-white">
            Solar that keeps your lights on after dark
          </h1>
          <p className="mt-5 max-w-md text-base sm:text-lg leading-relaxed text-white">
            Solar panels, inverters and batteries, supplied and installed from Addis Ababa.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5 sm:gap-3">
            <Link
              href="/catalog"
              className="inline-flex min-h-[52px] items-center gap-2 rounded-md bg-white px-4 text-[15px] sm:px-6 sm:text-base font-semibold text-[#4a0a0b] transition-colors hover:bg-[#f7e9e4]"
            >
              Explore equipment
              <ArrowRight className="hidden h-4 w-4 sm:block" />
            </Link>
            <Link
              href="/calculator"
              className="inline-flex min-h-[52px] items-center rounded-md border border-white/70 px-4 text-[15px] sm:px-6 sm:text-base font-semibold text-white transition-colors hover:bg-white/15"
            >
              Calculate my system
            </Link>
          </div>
        </div>

        <div className="solar-hero__stage">
          <div className={`solar-hero__poster ${ready ? 'opacity-0' : ''}`} aria-hidden="true" />
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="3D model of a house with solar panels on the roof, an inverter and batteries on the side wall, and a solar lantern in the garden"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y transition-opacity duration-500 active:cursor-grabbing ${ready ? 'opacity-100' : 'opacity-0'}`}
          />
          {HOTSPOTS.map(({ id, label, side }) => (
            <Link
              key={id}
              href={links[id]}
              ref={(el) => {
                hotspotRefs.current[id] = el;
              }}
              className={`solar-hotspot solar-hotspot--${side} ${ready ? '' : 'invisible'}`}
            >
              <span className="solar-hotspot__label">{label}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="bg-sara-red text-white">
        <div className="mx-auto grid max-w-[1700px] gap-x-12 gap-y-3 px-4 py-5 sm:px-8 md:pr-28 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] md:items-center">
          <div className="order-2 md:order-1">
            <p className="text-lg font-bold leading-tight">{status.title}</p>
            <p className="mt-0.5 text-sm text-white/85">{status.detail}</p>
          </div>

          <div className="order-1 md:order-2">
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <label htmlFor="solar-hour" className="font-semibold">
                Drag the sun through the day
              </label>
              <output htmlFor="solar-hour" className="font-semibold tabular-nums">
                {formatHour(hour)}
              </output>
            </div>
            <div className="solar-slider" style={{ '--progress': progress } as React.CSSProperties}>
              <span className="solar-slider__thumb" aria-hidden="true">
                {hour > 5.9 && hour < 18.1 ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </span>
              <input
                id="solar-hour"
                type="range"
                min={DAY_START}
                max={DAY_END}
                step={0.25}
                value={hour}
                aria-valuetext={`${formatHour(hour)}. ${status.title}. Battery ${battery} percent.`}
                onChange={(e) => {
                  cancelAnimationFrame(tweenRef.current);
                  setHour(Number(e.target.value));
                }}
              />
            </div>
          </div>

          <div className="order-3 flex items-center gap-3">
            <span className="relative block h-7 w-14 rounded border-2 border-white p-0.5" aria-hidden="true">
              <span className="block h-full rounded-[1px] bg-[#7fd49a]" style={{ width: `${battery}%` }} />
              <span className="absolute -right-[6px] top-1.5 h-2.5 w-1 rounded-r bg-white" />
            </span>
            <span className="text-sm">
              <span className="block text-lg font-bold leading-tight tabular-nums">{battery}%</span>
              Example battery
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
