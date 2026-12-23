import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        neutral: 'bg-[#F5F5F7] text-[#111111] border border-[#E5E5EA]',
        brand: 'bg-[#FFF3ED] text-[#F2541B] border border-[#FFD5BE]',
        saffron: 'bg-[#FFF6ED] text-[#EA580C] border border-[#FED7AA]',
        emerald: 'bg-[#ECFDF5] text-[#0D7A52] border border-[#BBF7D0]',
        warning: 'bg-amber-50 text-amber-800 border border-amber-200',
        danger: 'bg-rose-50 text-rose-800 border border-rose-200',
        indigo: 'bg-[#F4F4F6] text-[#18181B] border border-[#E4E4E7]',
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
