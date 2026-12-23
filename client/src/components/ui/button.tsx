import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2541B] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer min-h-[40px] active:scale-[0.985]',
  {
    variants: {
      variant: {
        default: 'montra-orange-cta text-white border border-[#E64D15]',
        secondary: 'bg-[#18181B] text-white hover:bg-[#27272A]',
        outline: 'border border-[#E6E6EA] bg-white text-[#111111] shadow-[0_1px_2px_rgba(17,17,17,0.03)] hover:bg-[#F7F7F9] hover:border-[#D4D4D8]',
        ghost: 'text-[#111111] hover:bg-[#F2F2F5]',
        destructive: 'bg-rose-700 text-white hover:bg-rose-800',
      },
      size: {
        default: 'px-4 py-2',
        sm: 'min-h-[34px] rounded-xl px-3.5 text-xs',
        lg: 'min-h-[46px] rounded-xl px-6 text-sm',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
