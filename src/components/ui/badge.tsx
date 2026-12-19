import * as React from 'react';
import { cn } from '../../lib/utils';

export function Badge({
  variant = 'default',
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: 'default' | 'gold' | 'green' | 'red' | 'muted';
}) {
  const styles = {
    default: 'bg-white/10 text-slate-100 border-white/20',
    gold: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    green: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    red: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
    muted: 'bg-slate-800/70 text-slate-300 border-slate-600/40',
  }[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles,
        className,
      )}
      {...props}
    />
  );
}
