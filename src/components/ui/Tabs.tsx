import { slideSelection } from '../../utils/motion';
import React from 'react';

export interface TabOption<T extends string = string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

export interface TabsProps<T extends string = string> {
  options: TabOption<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string = string>({
  options,
  value,
  onChange,
  className = '',
}: TabsProps<T>) {
  return (
    <div className={`tdp-tabs ${className}`.trim()} role="tablist">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          role="tab"
          ref={value === opt.id ? slideSelection : undefined} data-slide="soft"
          aria-selected={value === opt.id}
          className="tdp-tab-btn"
          onClick={() => onChange(opt.id)}
        >
          {opt.icon}
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );
}
