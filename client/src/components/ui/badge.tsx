import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-[0.01em]',
  {
    variants: {
      variant: {
        neutral: 'bg-[#F1F5F9] text-[#334155]',
        brand: 'bg-[#EFF6FF] text-[#1D4ED8]',
        saffron: 'bg-[#FFFBEB] text-[#B45309]',
        emerald: 'bg-[#ECFDF5] text-[#047857]',
        warning: 'bg-[#FFFBEB] text-[#B45309]',
        danger: 'bg-[#FFF1F2] text-[#BE123C]',
        indigo: 'bg-[#F1F5F9] text-[#0F172A]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
