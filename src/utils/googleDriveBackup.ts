import type { BrokerAccount, Trade } from '../types';
import { getTradeMistakes } from '../types';

export interface WeeklyBackupState {
  enabled: boolean;
  lastBackupAt: string | null;
  lastBackupMethod: 'gdrive' | 'csv' | null;
  lastBackupCount: number;
  lastDriveFileLink: string | null;
  googleClientId: string;
  snoozedUntil: string | null;
}

const STORAGE_KEY = 'traders_diary_weekly_tradelog_backup';
const WEEKLY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
const DRIVE_FOLDER_NAME = 'TradeDiary Backups';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: string; error_description?: string }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
          };
        };
      };
    };
  }
}

export function getWeeklyBackupState(): WeeklyBackupState {
  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
  const defaults: WeeklyBackupState = {
    enabled: true,
    lastBackupAt: null,
    lastBackupMethod: null,
    lastBackupCount: 0,
    lastDriveFileLink: null,
    googleClientId: envClientId,
    snoozedUntil: null,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<WeeklyBackupState>;
    return {
      ...defaults,
      ...parsed,
      googleClientId: parsed.googleClientId?.trim() || envClientId,
    };
  } catch {
    return defaults;
  }
}

export function saveWeeklyBackupState(patch: Partial<WeeklyBackupState>): WeeklyBackupState {
  const next = { ...getWeeklyBackupState(), ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    console.error('Failed to save weekly backup state:', e);
  }
  return next;
}

export function isWeeklyBackupDue(tradesCount: number): boolean {
  if (tradesCount <= 0) return false;
  const state = getWeeklyBackupState();
  if (!state.enabled) return false;

  const now = Date.now();
  if (state.snoozedUntil && new Date(state.snoozedUntil).getTime() > now) {
    return false;
  }
  if (!state.lastBackupAt) return true;
  const elapsed = now - new Date(state.lastBackupAt).getTime();
  return elapsed >= WEEKLY_INTERVAL_MS;
}

export function snoozeWeeklyBackup(days = 2): WeeklyBackupState {
  const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  return saveWeeklyBackupState({ snoozedUntil: until });
}

export function getNextBackupDateLabel(lastBackupAt: string | null): string {
  if (!lastBackupAt) return 'Due now (No backup yet)';
  const nextMs = new Date(lastBackupAt).getTime() + WEEKLY_INTERVAL_MS;
  if (nextMs <= Date.now()) return 'Due now';
  return new Date(nextMs).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const escapeCsvCell = (val: unknown): string => {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Generates a universal, human-readable UTF-8 CSV (with Excel BOM) containing ONLY Trade Logs.
 * Can be opened directly in Excel, Google Sheets, or imported into any other trading journal software.
 */
export function generatePortableTradeLogCSV(
  trades: Trade[],
  brokerAccounts: BrokerAccount[]
): { csvContent: string; filename: string; count: number } {
  const accMap = new Map(brokerAccounts.map((a) => [a.id, a]));
  const sorted = [...trades].sort((a, b) => {
    const d = (a.date || '').localeCompare(b.date || '');
    if (d !== 0) return d;
    return (a.entryTime || '').localeCompare(b.entryTime || '');
  });

  const headers = [
    'Date',
    'ExitDate',
    'EntryTime',
    'ExitTime',
    'Account',
    'Broker',
    'Segment',
    'Product',
    'Action',
    'Symbol',
    'StrikePrice',
    'OptionType',
    'Qty',
    'EntryPrice',
    'ExitPrice',
    'GrossPnL',
    'Brokerage',
    'Taxes',
    'NetPnL',
    'ROI_Pct',
    'StopLoss',
    'Target',
    'ActualRR',
    'Strategy',
    'SetupType',
    'HoldingType',
    'Emotion',
    'Mistakes',
    'Tags',
    'Notes',
    'ChartURL',
  ];

  const rows = sorted.map((t) => {
    const acc = t.brokerAccountId ? accMap.get(t.brokerAccountId) : undefined;
    const accountLabel = acc ? `${acc.accountName} (${acc.broker})` : t.broker || 'Primary';
    const mistakes = getTradeMistakes(t).join(' | ');
    const tags = (t.tags || []).join(' ');

    return [
      t.date,
      t.exitDate || t.date,
      t.entryTime,
      t.exitTime,
      accountLabel,
      t.broker || acc?.broker || 'Other',
      t.segment,
      t.product,
      t.action,
      t.symbol,
      t.strikePrice || '',
      t.optionType && t.optionType !== 'None' ? t.optionType : '',
      t.qty,
      t.entryPrice,
      t.exitPrice,
      t.grossPnL,
      t.brokerage,
      t.taxes,
      t.netPnL,
      t.roi,
      t.stopLoss || '',
      t.target || '',
      t.actualRR || '',
      t.strategy || '',
      t.setupType && t.setupType !== 'None' ? t.setupType : '',
      t.holdingType || '',
      t.emotion || '',
      mistakes === 'None' ? '' : mistakes,
      tags,
      t.notes || '',
      t.chartUrl || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const today = new Date().toISOString().split('T')[0];
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  return {
    csvContent,
    filename: `TradeDiary_TradeLogs_${today}.csv`,
    count: sorted.length,
  };
}

export function downloadPortableTradeLogCSV(
  trades: Trade[],
  brokerAccounts: BrokerAccount[]
): { filename: string; count: number } {
  const { csvContent, filename, count } = generatePortableTradeLogCSV(trades, brokerAccounts);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  saveWeeklyBackupState({
    lastBackupAt: new Date().toISOString(),
    lastBackupMethod: 'csv',
    lastBackupCount: count,
    snoozedUntil: null,
  });

  return { filename, count };
}

function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script.'));
    document.head.appendChild(script);
  });
}

async function requestDriveAccessToken(clientId: string): Promise<string> {
  await loadGoogleIdentityScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth client is unavailable.');
  }

  return new Promise((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google authorization failed.'));
          return;
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google sign-in popup was closed or blocked.'));
      },
    });
    tokenClient.requestAccessToken({ prompt: '' });
  });
}

async function findOrCreateBackupFolder(accessToken: string): Promise<string> {
  const query = encodeURIComponent(
    `name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!searchRes.ok) {
    throw new Error('Unable to search Google Drive folders.');
  }
  const searchJson = (await searchRes.json()) as { files?: { id: string; name: string }[] };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    throw new Error('Unable to create TradeDiary Backups folder in Google Drive.');
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadTradeLogsToGoogleDrive(
  trades: Trade[],
  brokerAccounts: BrokerAccount[],
  clientIdOverride?: string
): Promise<{ fileId: string; filename: string; webViewLink: string; count: number }> {
  const state = getWeeklyBackupState();
  const clientId = (clientIdOverride ?? state.googleClientId).trim();
  if (!clientId) {
    throw new Error('Google OAuth Client ID is not configured.');
  }

  const { csvContent, filename, count } = generatePortableTradeLogCSV(trades, brokerAccounts);
  const accessToken = await requestDriveAccessToken(clientId);
  const folderId = await findOrCreateBackupFolder(accessToken);

  const boundary = '-------TradeDiaryBackupBoundary' + Date.now();
  const metadata = {
    name: filename,
    parents: [folderId],
    mimeType: 'text/csv',
    description: `TradeDiary Pro Weekly Trade Log Backup (${count} trades). Opens directly in Excel, Google Sheets, or any trading journal.`,
  };

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/csv; charset=UTF-8\r\n\r\n` +
    `${csvContent}\r\n` +
    `--${boundary}--`;

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Google Drive upload failed: ${errText || uploadRes.statusText}`);
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
  };

  const link = uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`;
  saveWeeklyBackupState({
    lastBackupAt: new Date().toISOString(),
    lastBackupMethod: 'gdrive',
    lastBackupCount: count,
    lastDriveFileLink: link,
    googleClientId: clientId,
    snoozedUntil: null,
  });

  return {
    fileId: uploaded.id,
    filename: uploaded.name || filename,
    webViewLink: link,
    count,
  };
}
