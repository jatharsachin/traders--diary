import { exitToast } from '../utils/motion';
import React, { useEffect, useState } from 'react';
import { toast, type ToastItem } from '../utils/toast';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const unsubscribe = toast.subscribe((items) => {
      setToasts(items);
    });
    return unsubscribe;
  }, []);

  if (toasts.length === 0) return null;

  const getToastConfig = (type: ToastItem['type']) => {
    switch (type) {
      case 'success':
        return {
          icon: <CheckCircle2 size={16} color="var(--profit)" />,
          borderColor: 'var(--profit-border)',
          bg: 'var(--profit-bg)',
          textColor: 'var(--profit)'
        };
      case 'error':
        return {
          icon: <AlertCircle size={16} color="var(--loss)" />,
          borderColor: 'var(--loss-border)',
          bg: 'var(--loss-bg)',
          textColor: 'var(--loss)'
        };
      case 'warning':
        return {
          icon: <AlertTriangle size={16} color="var(--warning)" />,
          borderColor: 'var(--warning-border)',
          bg: 'var(--warning-bg)',
          textColor: 'var(--warning)'
        };
      default:
        return {
          icon: <Info size={16} color="var(--accent)" />,
          borderColor: 'var(--border-strong)',
          bg: 'var(--accent-subtle)',
          textColor: 'var(--accent)'
        };
    }
  };

  return (
    <div 
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        zIndex: 999999,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        pointerEvents: 'none',
        maxWidth: '380px',
        width: 'calc(100% - 40px)'
      }}
    >
      {toasts.map((item) => {
        const config = getToastConfig(item.type);
        return (
          <div
            key={item.id} ref={exitToast} className="motion-toast"
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface-elevated)',
              border: `1px solid ${config.borderColor}`,
              boxShadow: 'var(--shadow-md)',
              transition: 'all var(--duration-fast) var(--ease-standard)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
              <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                {config.icon}
              </div>
              <span 
                style={{ 
                  fontSize: '0.78rem', 
                  fontWeight: 600, 
                  color: 'var(--text-main)', 
                  lineHeight: '1.35',
                  wordBreak: 'break-word'
                }}
              >
                {item.message}
              </span>
            </div>
            <button
              onClick={() => toast.dismiss(item.id)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-dim)',
                cursor: 'pointer',
                padding: '2px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0
              }}
              title="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
