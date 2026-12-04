import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from './cn';

/** Buttons press down like a key: a lower edge that disappears on press. */
export const buttonVariants = cva(
  [
    'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control px-5 font-semibold',
    'transition-[translate,box-shadow,background-color] duration-150 ease-out',
    'active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0',
  ],
  {
    variants: {
      variant: {
        primary:
          'bg-sapphire text-white shadow-[0_3px_0_var(--color-sapphire-deep)] hover:bg-sapphire-deep active:shadow-[0_1px_0_var(--color-sapphire-deep)]',
        quiet:
          'border border-line bg-surface text-ink shadow-[0_3px_0_var(--color-line)] hover:bg-sapphire-soft active:shadow-[0_1px_0_var(--color-line)]',
        light:
          'bg-paper text-night shadow-[0_3px_0_rgb(255_255_255/0.35)] hover:bg-lotus active:shadow-none',
        danger:
          'border border-alert bg-surface text-alert shadow-[0_3px_0_var(--color-alert)] hover:bg-lotus active:shadow-[0_1px_0_var(--color-alert)]',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
);

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
