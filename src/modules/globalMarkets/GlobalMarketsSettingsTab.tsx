import { VenueLogo } from './VenueLogo';
import { FeeEditor } from './ExchangeTools';
import React, { useState } from 'react';
import { Archive, Download, Plus, ShieldCheck, TrendingUp, Upload } from 'lucide-react';
import { useGlobalMarketsStore } from './useGlobalMarketsStore';
import { VENUE_TEMPLATES } from './templates';
import { exportCashEventsToCsv, exportPositionsToCsv } from './csv';
import { validateLogoUpload } from './storage';

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function GlobalMarketsSettingsTab() {
  const store = useGlobalMarketsStore();
  const accounts = store.accounts.filter(a => a.marketType === 'perpetual_futures' && a.userId === store.userId);
  const accountIds = new Set(accounts.map((a) => a.id));
  const positions = store.positions.filter(p => p.marketType === 'perpetual_futures' && p.contractSnapshot.contractType === 'linear_perpetual' && accountIds.has(p.accountId));
  const cashEvents = store.cashEvents.filter((c) => accountIds.has(c.accountId));

  const [venueTemplateId, setVenueTemplateId] = useState('shark_exchange');
  const [venueName, setVenueName] = useState('Shark Exchange');
  const [nickname, setNickname] = useState('');
  const [accCurrency, setAccCurrency] = useState('USDT');
  const [accTimezone, setAccTimezone] = useState('Asia/Kolkata');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);
  const [fxFrom, setFxFrom] = useState('USDT');
  const [fxRate, setFxRate] = useState('');
  const [backupText, setBackupText] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = VENUE_TEMPLATES.find((v) => v.id === venueTemplateId) || VENUE_TEMPLATES[0];
    const res = store.saveAccount({
      venueId: tpl.id,
      venueName: venueName.trim() || tpl.name,
      nickname: nickname.trim(),
      marketType: tpl.marketType,
      accountCurrency: accCurrency.trim().toUpperCase() || tpl.defaultCurrency,
      timezone: accTimezone.trim() || tpl.defaultTimezone,
      isDefault: !store.accounts.some(a => a.marketType === tpl.marketType && !a.archived),
      archived: false,
      logoDataUrl,
      activeFeeScheduleId: tpl.defaultFeeSchedule.id,
      feeHistory: [{ ...tpl.defaultFeeSchedule, currency: accCurrency.trim().toUpperCase() || tpl.defaultCurrency }],
      legalNote: tpl.legalNote,
    });
    if (res.ok) {
      setNickname('');
      setLogoDataUrl(undefined);
      setFeedback({ kind: 'ok', text: 'Exchange account saved in isolated Global Markets storage.' });
    } else {
      setFeedback({ kind: 'err', text: res.error || 'Could not create account.' });
    }
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateLogoUpload(file);
    if (!check.valid) {
      setFeedback({ kind: 'err', text: check.error || 'Invalid logo file.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingUp size={16} /> Global Markets Setup & Master Data
          </h3>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Strictly isolated from Indian Markets (<code>tdp_gm_v1_*</code> / <code>gm_*</code> tables).
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
            <ShieldCheck size={13} />
            {store.sync.status === 'synced' ? 'Cloud Synced' : `${store.sync.status} (${store.sync.pendingOpsCount})`}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: 11, padding: '4px 10px' }}
            disabled={store.sync.status === 'pending'}
            onClick={() => void store.syncNow()}
          >
            Sync Now
          </button>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            fontSize: 12,
            background: feedback.kind === 'err' ? 'var(--loss-bg)' : 'var(--profit-bg)',
            color: feedback.kind === 'err' ? 'var(--loss)' : 'var(--profit)',
            border: `1px solid ${feedback.kind === 'err' ? 'var(--loss-border)' : 'var(--profit-border)'}`,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. Exchange Accounts */}
      <form onSubmit={handleCreateAccount} className="glass-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, padding: 14 }}>
        <div style={{ gridColumn: '1 / -1', fontSize: 12, fontWeight: 600, color: 'var(--text-main)' }}>
          Add Global Markets Exchange Account
        </div>
        <div>
          <label className="tdp-label">Exchange Template</label>
          <select
            className="tdp-select"
            value={venueTemplateId}
            onChange={(e) => {
              const id = e.target.value;
              setVenueTemplateId(id);
                  setLogoDataUrl(undefined);
              const tpl = VENUE_TEMPLATES.find((v) => v.id === id);
              if (tpl) {
                setVenueName(tpl.name);
                setAccCurrency(tpl.defaultCurrency);
                setAccTimezone(tpl.defaultTimezone);
              }
            }}
          >
            {VENUE_TEMPLATES.filter(v => v.marketType === 'perpetual_futures').map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="tdp-label"><VenueLogo venue={{venueName, logoDataUrl}} size={20} /> Display Name</label>
          <input className="tdp-input" value={venueName} onChange={(e) => setVenueName(e.target.value)} required />
        </div>
        <div>
          <label className="tdp-label">Nickname</label>
          <input className="tdp-input" placeholder="e.g. Main Futures" value={nickname} onChange={(e) => setNickname(e.target.value)} required />
        </div>
        <div>
          <label className="tdp-label">Currency</label>
          <select className="tdp-select" value={accCurrency} onChange={e=>setAccCurrency(e.target.value)}>
                {venueTemplateId !== 'delta_india' && <option>USDT</option>}
                <option>INR</option>
                {venueTemplateId === 'custom_perp' && <option>USD</option>}
              </select>
        </div>
        <div>
          <label className="tdp-label">Timezone</label>
          <input className="tdp-input" value={accTimezone} onChange={(e) => setAccTimezone(e.target.value)} required />
        </div>
        <div>
          <label className="tdp-label">Logo (PNG/WebP/JPEG)</label>
          <input className="tdp-input" type="file" key={venueTemplateId} accept="image/png,image/webp,image/jpeg" onChange={handleLogoFile} style={{ paddingTop: 6 }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'end' }}>
          <button type="submit" className="btn btn-primary" style={{ fontSize: 12 }}>
            <Plus size={13} /> Add Account
          </button>
        </div>
      </form>

      {accounts.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
          {accounts.map((acc) => (
            <div key={acc.id} className="glass-card" style={{ padding: 10, opacity: acc.archived ? 0.65 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <VenueLogo venue={acc} size={28} />
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>{acc.venueName} — {acc.nickname}</div>
                    <div style={{ fontSize: 10, color: 'var(--dim)' }}>{acc.accountCurrency} • {acc.timezone}</div>
                  </div>
                </div>
                <button type="button" className="btn btn-secondary" style={{ fontSize: 10, padding: '3px 7px' }} onClick={() => store.archiveAccount(acc.id, !acc.archived)}>
                  <Archive size={11} /> {acc.archived ? 'Restore' : 'Archive'}
                </button>
              </div>
              <FeeEditor account={acc} />
            </div>
          ))}
        </div>
      )}

      {/* 2. Reporting & Settlement FX Rate (Master — affects future trades only) */}
      <div className="glass-card" style={{ padding: 14, display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
        <div style={{ width: '100%', fontSize: 12, fontWeight: 600 }}>USDT / USD → INR Master Rate (applies to future trades only)</div>
        <div>
          <label className="tdp-label">Currency to INR</label>
          <input className="tdp-input" value={fxFrom} onChange={(e) => setFxFrom(e.target.value)} style={{ width: 100 }} />
        </div>
        <div>
          <label className="tdp-label">Rate (INR per 1 unit)</label>
          <input className="tdp-input" placeholder="106" value={fxRate} onChange={(e) => setFxRate(e.target.value)} style={{ width: 130 }} />
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ fontSize: 12 }}
          onClick={() => {
            if (!fxRate.trim()) return;
            store.addFxRate({
              fromCurrency: fxFrom.trim().toUpperCase(),
              toCurrency: 'INR',
              rate: fxRate.trim(),
              asOfUtc: new Date().toISOString(),
              source: 'Manual reporting rate',
              kind: 'reporting',
            });
            const error = useGlobalMarketsStore.getState().lastActionError;
            if (error) return setFeedback({ kind: 'err', text: error });
            setFxRate('');
            setFeedback({ kind: 'ok', text: `Saved manual ${fxFrom.toUpperCase()}→INR rate.` });
          }}
        >
          Save Rate
        </button>
      </div>

      {/* 3. Exports & Backup */}
      <div className="glass-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>Exports & Module-Only Backup</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={() => downloadTextFile('global-markets-positions.csv', exportPositionsToCsv(positions), 'text/csv;charset=utf-8')}>
            <Download size={13} /> Positions CSV
          </button>
          <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={() => downloadTextFile('global-markets-wallet.csv', exportCashEventsToCsv(cashEvents), 'text/csv;charset=utf-8')}>
            <Download size={13} /> Wallet CSV
          </button>
          <button type="button" className="btn btn-primary" style={{ fontSize: 12 }} onClick={() => downloadTextFile('global-markets-backup-v1.json', store.exportBackupJson(), 'application/json')}>
            <Download size={13} /> Export JSON Backup
          </button>
        </div>
        <textarea
          className="tdp-input"
          rows={3}
          placeholder="Paste global-markets-backup-v1.json here to restore (rejects legacy & cross-user files)..."
          style={{ height: 'auto', padding: 8, fontSize: 11, fontFamily: 'var(--font-mono)' }}
          value={backupText}
          onChange={(e) => setBackupText(e.target.value)}
        />
        <div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: 12 }}
            onClick={() => {
              const res = store.restoreFromBackup(backupText, 'merge');
              setFeedback(res.ok ? { kind: 'ok', text: 'Merged backup into Global Markets storage.' } : { kind: 'err', text: res.error || 'Restore failed.' });
            }}
          >
            <Upload size={13} /> Merge Backup
          </button>
        </div>
      </div>
    </div>
  );
}
