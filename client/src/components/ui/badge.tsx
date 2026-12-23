import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        neutral: 'bg-paper-2 text-ink border-rule',
        brand: 'bg-brand-soft text-brand-deep border-brand-line',
        saffron: 'bg-brand-soft text-brand-deep border-brand-line',
        emerald: 'bg-success-soft text-success border-success-line',
        warning: 'bg-warning-soft text-warning border-warning-line',
        danger: 'bg-danger-soft text-danger border-danger-line',
        indigo: 'bg-info-soft text-info border-info-line',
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
