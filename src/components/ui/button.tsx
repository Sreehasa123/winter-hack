import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-[#B3202A] text-white hover:bg-[#961922] shadow-lg shadow-[#B3202A]/25',
        secondary: 'bg-[#0F5132] text-white hover:bg-[#0c4228] shadow-lg shadow-[#0F5132]/25',
        gold: 'bg-[#F5C542] text-[#0B132B] font-semibold hover:bg-[#e8b832] shadow-lg shadow-amber-400/20',
        outline: 'border border-white/20 bg-white/5 text-slate-100 hover:bg-white/15',
        ghost: 'text-slate-200 hover:bg-white/10',
        danger: 'bg-rose-700 text-white hover:bg-rose-800',
      },
      size: {
        sm: 'h-9 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
  ),
);
Button.displayName = 'Button';
