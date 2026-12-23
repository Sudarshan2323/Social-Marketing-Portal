import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'flex min-h-[42px] w-full rounded-xl border border-[#CBD5E1]/70 bg-white/75 px-3.5 py-2 text-sm text-[#0F172A] backdrop-blur-md placeholder:text-[#94A3B8] transition-all duration-150 focus-visible:outline-none focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/25 focus-visible:border-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[92px] w-full rounded-xl border border-[#CBD5E1]/70 bg-white/75 px-3.5 py-2.5 text-sm text-[#0F172A] backdrop-blur-md placeholder:text-[#94A3B8] transition-all duration-150 focus-visible:outline-none focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/25 focus-visible:border-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(
        'flex min-h-[42px] w-full rounded-xl border border-[#CBD5E1]/70 bg-white/75 px-3 py-2 text-sm text-[#0F172A] backdrop-blur-md transition-all duration-150 focus-visible:outline-none focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/25 focus-visible:border-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
});
Select.displayName = 'Select';
