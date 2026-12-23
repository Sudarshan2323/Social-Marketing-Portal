import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg text-sm font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer min-h-[40px] active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-[#0F172A] text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:bg-[#1D4ED8] hover:shadow-[0_8px_18px_-10px_rgba(29,78,216,0.55)]',
        accent:
          'bg-[#1D4ED8] text-white shadow-[0_1px_2px_rgba(29,78,216,0.2)] hover:bg-[#1E40AF]',
        secondary: 'bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0]',
        outline:
          'border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
        ghost: 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]',
        destructive: 'bg-[#BE123C] text-white hover:bg-[#9F1239]',
      },
      size: {
        default: 'px-4 py-2',
        sm: 'min-h-[34px] rounded-lg px-3.5 text-xs',
        lg: 'min-h-[46px] rounded-xl px-6 text-sm font-semibold',
        icon: 'h-10 w-10 p-0 rounded-lg',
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
