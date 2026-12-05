import React from 'react';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
}

export const Tooltip: React.FC<TooltipProps> = ({ content, children }) => {
  return (
    <span className="tdp-tooltip-wrap">
      {children}
      <span className="tdp-tooltip" role="tooltip">
        {content}
      </span>
    </span>
  );
};
