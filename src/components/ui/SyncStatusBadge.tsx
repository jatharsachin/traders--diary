import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, AlertCircle, RefreshCw } from 'lucide-react';
import { subscribeSyncStatus, type CloudSyncSnapshot } from '../../utils/supabaseClient';

export const SyncStatusBadge: React.FC = () => {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [sync, setSync] = useState<CloudSyncSnapshot>({ state: 'synced', lastSyncAt: null });

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const unsub = subscribeSyncStatus(setSync);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsub();
    };
  }, []);

  const displayState = !online ? 'offline' : sync.state;
  const lastSyncLabel = sync.lastSyncAt
    ? new Date(sync.lastSyncAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Not synced yet this session';

  const config =
    displayState === 'offline'
      ? { label: 'Offline', color: 'var(--warning)', bg: 'var(--warning-bg)', border: 'var(--warning-border)', icon: <CloudOff size={12} /> }
      : displayState === 'pending'
      ? { label: 'Pending', color: 'var(--accent)', bg: 'var(--accent-subtle)', border: 'var(--border-strong)', icon: <RefreshCw size={12} /> }
      : displayState === 'error'
      ? { label: 'Error', color: 'var(--loss)', bg: 'var(--loss-bg)', border: 'var(--loss-border)', icon: <AlertCircle size={12} /> }
      : { label: 'Synced', color: 'var(--profit)', bg: 'var(--profit-bg)', border: 'var(--profit-border)', icon: <Cloud size={12} /> };

  return (
    <span
      className="tdp-badge"
      title={`Sync: ${config.label} • Last sync: ${lastSyncLabel}`}
      style={{
        color: config.color,
        background: config.bg,
        borderColor: config.border,
        fontSize: '0.69rem',
        padding: '3px 9px',
        height: '28px',
        cursor: 'default',
      }}
    >
      {config.icon}
      <span>{config.label}</span>
    </span>
  );
};
