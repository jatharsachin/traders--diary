import { useState } from 'react';
import { MonitorSmartphone, LogOut, ShieldCheck } from 'lucide-react';
import { getDeviceLabel, getOrCreateDeviceId, MAX_ACTIVE_DEVICES, signOutOtherDevices } from '../utils/deviceSessionGuard';
import { useTradeStore } from '../store/useTradeStore';
import { toast } from '../utils/toast';

export function DeviceSessionSettings() {
  const sessionUser = useTradeStore((s) => s.sessionUser);
  const [busy, setBusy] = useState(false);
  const deviceId = getOrCreateDeviceId();
  const deviceLabel = getDeviceLabel();

  const handleSignOutOthers = async () => {
    setBusy(true);
    const res = await signOutOtherDevices(sessionUser?.id);
    setBusy(false);
    if (res.ok) {
      toast.success('Signed out of all other devices!');
    } else {
      toast.error(res.error || 'Could not revoke other sessions.');
    }
  };

  return (
    <div className="glass-card" style={{ padding: '20px', border: '1px solid rgba(56, 189, 248, 0.28)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <MonitorSmartphone size={17} color="#38bdf8" />
          Multi-Device Login Control (Max {MAX_ACTIVE_DEVICES} Devices)
        </h3>
        <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8' }}>
          Active Session
        </span>
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 14px', lineHeight: 1.55 }}>
        एकाच खात्यावर एकाच वेळी कमाल {MAX_ACTIVE_DEVICES} डिव्हाइसवर लॉगिन मर्यादा ठेवता येते. इतर सर्व डिव्हाइसवरून त्वरित लॉगआउट करण्यासाठी खालील बटण वापरा.
      </p>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '12px', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ShieldCheck size={18} color="#10b981" />
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{deviceLabel} (This Device)</div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>ID: {deviceId}</div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={handleSignOutOthers}
          style={{ fontSize: '0.78rem', color: 'var(--color-loss)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <LogOut size={14} /> {busy ? 'Signing out...' : 'Sign Out Other Devices'}
        </button>
      </div>
    </div>
  );
}
