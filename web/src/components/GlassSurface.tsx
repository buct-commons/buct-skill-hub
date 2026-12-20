import type { HTMLAttributes } from 'react';

type Tone = 'chrome' | 'hero' | 'panel' | 'card';

// Static chrome and content share the glass tokens without a canvas, backdrop capture or hydration.
// Small interactive controls continue to use the vendored liquid-glass components.
export function GlassSurface({ tone = 'panel', className = '', ...props }: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) {
  return <div {...props} data-glass-surface="" className={`glass-surface glass-${tone} ${className}`} />;
}
