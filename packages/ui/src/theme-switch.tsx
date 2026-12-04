'use client';

import { useEffect } from 'react';
import { cn } from './cn';
import { THEME_COOKIE } from './theme-cookie';
const YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

type Scheme = 'light' | 'dark';

function systemScheme(): Scheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function storedScheme(): Scheme | null {
  const match = document.cookie.match(/(?:^|;\s*)color-scheme=(light|dark)/);
  return (match?.[1] as Scheme | undefined) ?? null;
}

/** Writes the choice into the color-scheme meta tag, which the theme maps to CSS. */
function apply(scheme: Scheme | null) {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.prepend(meta);
  }
  meta.content = scheme ?? 'light dark';
}

function store(scheme: Scheme | null) {
  document.cookie = scheme
    ? `${THEME_COOKIE}=${scheme}; path=/; max-age=${YEAR_IN_SECONDS}; samesite=lax`
    : `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax`;
  try {
    // Only so other open tabs hear about the change through the storage event.
    if (scheme) localStorage.setItem(THEME_COOKIE, scheme);
    else localStorage.removeItem(THEME_COOKIE);
  } catch {
    // Site data blocked: the page still changes, it just is not shared.
  }
}

/**
 * A two-state switch between the system scheme and its opposite. It shows the scheme
 * the page is in now, drawn by CSS so it is right before this script runs. Choosing the
 * scheme the system already uses forgets the choice, so the site follows the system
 * again instead of being pinned to it.
 */
export function ThemeSwitch({ className }: { className?: string }) {
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === THEME_COOKIE) apply(storedScheme());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function toggle() {
    const rendered = storedScheme() ?? systemScheme();
    const target: Scheme = rendered === 'dark' ? 'light' : 'dark';
    const next = target === systemScheme() ? null : target;
    store(next);
    apply(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        'grid size-11 place-items-center rounded-full border border-line bg-surface text-ink hover:bg-sunk',
        className,
      )}
    >
      <span className="ui-when-light">
        <SunIcon />
        <span className="sr-only">Switch to the dark theme</span>
      </span>
      <span className="ui-when-dark">
        <MoonIcon />
        <span className="sr-only">Switch to the light theme</span>
      </span>
    </button>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
      </g>
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor" />
    </svg>
  );
}
