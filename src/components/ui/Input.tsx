import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  mono?: boolean;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  mono = false,
  id,
  className = '',
  ...rest
}) => {
  return (
    <div className="tdp-field">
      {label && (
        <label htmlFor={id} className="tdp-label">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`tdp-input ${mono ? 'tdp-input--mono' : ''} ${error ? 'tdp-input--error' : ''} ${className}`.trim()}
        {...rest}
      />
      {error && <span className="tdp-field-error">{error}</span>}
    </div>
  );
};

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  error,
  id,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div className="tdp-field">
      {label && (
        <label htmlFor={id} className="tdp-label">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`tdp-select ${error ? 'tdp-select--error' : ''} ${className}`.trim()}
        {...rest}
      >
        {children}
      </select>
      {error && <span className="tdp-field-error">{error}</span>}
    </div>
  );
};
