import { exitDialog } from '../../utils/motion';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { IconButton } from './Button';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string | number;
  maxHeight?: string | number;
  zIndex?: number;
  closeOnBackdropClick?: boolean;
  confirmOnEscape?: boolean;
  confirmMessage?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  headerActions,
  footer,
  children,
  maxWidth = '640px',
  maxHeight = '90vh',
  zIndex = 99999,
  closeOnBackdropClick = false,
  confirmOnEscape = false,
  confirmMessage = 'Do you want to discard unsaved changes and close?',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmOnEscape && !window.confirm(confirmMessage)) return;
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, confirmOnEscape, confirmMessage]);

  if (!isOpen) return null;

  return createPortal(
    <div
      ref={exitDialog} className="tdp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      style={{ zIndex }}
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <div
        className="tdp-modal"
        style={{ width: '95vw', maxWidth, maxHeight }}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || icon || headerActions) && (
          <div className="tdp-modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              {icon}
              <div style={{ minWidth: 0 }}>
                {typeof title === 'string' ? (
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 'var(--text-md)',
                      fontWeight: 700,
                      color: 'var(--text)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {title}
                  </h2>
                ) : (
                  title
                )}
                {subtitle && (
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--muted)', marginTop: '2px' }}>
                    {subtitle}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              {headerActions}
              <IconButton label="Close modal" size="sm" onClick={onClose}>
                <X size={16} />
              </IconButton>
            </div>
          </div>
        )}

        <div className="tdp-modal-body" style={{ flexGrow: 1 }}>
          {children}
        </div>

        {footer && <div className="tdp-modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};
