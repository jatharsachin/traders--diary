import React from 'react';
import { X } from 'lucide-react';

interface AdminBoxedInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label?: string;
  leadingIcon?: React.ReactNode;
  prefix?: string;
  suffix?: string;
  onClear?: () => void;
  error?: string;
}

export function AdminBoxedInput({
  label,
  leadingIcon,
  prefix,
  suffix,
  onClear,
  error,
  className = '',
  value,
  ...rest
}: AdminBoxedInputProps) {
  return (
    <div className="tdp-admin-field">
      {label && <label className="tdp-admin-label">{label}</label>}
      <div className={`tdp-boxed-wrap ${error ? 'has-error' : ''}`}>
        {leadingIcon && <span style={{ color: 'var(--muted)', display: 'inline-flex', flexShrink: 0 }}>{leadingIcon}</span>}
        {prefix && <span className="tdp-boxed-affix">{prefix}</span>}
        <input className={`tdp-boxed-input ${className}`} value={value} {...rest} />
        {onClear && typeof value === 'string' && value.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear input"
            style={{ background: 'transparent', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '2px', display: 'inline-flex' }}
          >
            <X size={14} />
          </button>
        )}
        {suffix && <span className="tdp-boxed-affix">{suffix}</span>}
      </div>
      {error && <span className="tdp-admin-error">{error}</span>}
    </div>
  );
}

interface AdminBoxedSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export function AdminBoxedSelect({ label, error, children, className = '', ...rest }: AdminBoxedSelectProps) {
  return (
    <div className="tdp-admin-field">
      {label && <label className="tdp-admin-label">{label}</label>}
      <select className={`tdp-boxed-select ${className}`} {...rest}>
        {children}
      </select>
      {error && <span className="tdp-admin-error">{error}</span>}
    </div>
  );
}

interface AdminBoxedTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function AdminBoxedTextarea({ label, error, className = '', ...rest }: AdminBoxedTextareaProps) {
  return (
    <div className="tdp-admin-field">
      {label && <label className="tdp-admin-label">{label}</label>}
      <textarea className={`tdp-boxed-textarea ${className}`} {...rest} />
      {error && <span className="tdp-admin-error">{error}</span>}
    </div>
  );
}
