import { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
  iconOnly?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'pitwall-btn-primary',
  secondary: 'pitwall-btn-secondary',
  ghost: 'pitwall-btn-ghost',
  danger: 'pitwall-btn-danger',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'pitwall-btn-sm text-[11px]',
  md: 'pitwall-btn-md text-xs',
  lg: 'pitwall-btn-lg text-xs',
};

export function Button({
  variant = 'ghost',
  size = 'md',
  active = false,
  iconOnly = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const activeCls = active ? 'pitwall-btn-active' : '';
  const iconCls = iconOnly ? 'pitwall-btn-icon px-0' : '';
  return (
    <button
      type={type}
      className={`${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${activeCls} ${iconCls} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
