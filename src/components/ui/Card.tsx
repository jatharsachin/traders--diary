import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  padded = true,
  interactive = false,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      className={`tdp-card ${padded ? 'tdp-card--padded' : ''} ${interactive ? 'tdp-card--interactive' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
};
