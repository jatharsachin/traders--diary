import { X } from 'lucide-react';

interface ScreenshotLightboxProps {
  src: string;
  title: string;
  onClose: () => void;
}

export function ScreenshotLightbox({ src, title, onClose }: ScreenshotLightboxProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: 'rgba(5, 5, 8, 0.88)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(94vw, 1200px)',
          maxHeight: '90svh',
          overflowY: 'auto',
          borderRadius: '14px',
          border: '1px solid var(--border-strong)',
          background: 'var(--surface)',
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 16px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface-elevated)',
          }}
        >
          <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)' }}>{title}</span>
          <button type="button" className="btn btn-secondary" onClick={onClose} style={{ padding: '4px 8px' }} aria-label="Close zoom">
            <X size={15} />
          </button>
        </div>
        <img src={src} alt={title} style={{ width: '100%', height: 'auto', display: 'block' }} />
      </div>
    </div>
  );
}
