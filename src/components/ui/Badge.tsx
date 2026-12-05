import React from 'react';

export type BadgeTone = 'neutral' | 'accent' | 'profit' | 'loss' | 'warning';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  className = '',
  children,
  ...rest
}) => {
  return (
    <span className={`tdp-badge tdp-badge--${tone} ${className}`.trim()} {...rest}>
      {children}
    </span>
  );
};
