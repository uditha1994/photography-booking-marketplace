'use client';

import { type ComponentProps, type PointerEvent, useRef } from 'react';
import { cn } from './cn';

const MAX_DEGREES = 10;

/**
 * Tilts toward the pointer in 3D. Only a mouse or pen moves it, so touch scrolling
 * never fights the effect. The CSS decides whether motion is allowed at all.
 */
export function Tilt({ className, children, ...props }: ComponentProps<'div'>) {
  const ref = useRef<HTMLDivElement>(null);

  function move(event: PointerEvent<HTMLDivElement>) {
    const element = ref.current;
    if (!element || event.pointerType === 'touch') return;
    const box = element.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    element.style.setProperty('--ry', `${(x - 0.5) * 2 * MAX_DEGREES}deg`);
    element.style.setProperty('--rx', `${(0.5 - y) * 2 * MAX_DEGREES}deg`);
    element.style.setProperty('--gx', `${x * 100}%`);
    element.style.setProperty('--gy', `${y * 100}%`);
    element.dataset.active = '';
  }

  function leave() {
    const element = ref.current;
    if (!element) return;
    element.style.setProperty('--rx', '0deg');
    element.style.setProperty('--ry', '0deg');
    delete element.dataset.active;
  }

  return (
    <div
      ref={ref}
      onPointerMove={move}
      onPointerLeave={leave}
      className={cn('chaya-tilt', className)}
      {...props}
    >
      {children}
    </div>
  );
}
