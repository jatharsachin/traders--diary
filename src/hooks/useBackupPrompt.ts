import { useState, useEffect } from 'react';
import type { BrokerAccount, Trade } from '../types';
import {
  isWeeklyBackupDue,
  snoozeWeeklyBackup,
  getWeeklyBackupState,
  downloadPortableTradeLogCSV,
  uploadTradeLogsToGoogleDrive,
} from '../utils/googleDriveBackup';
import { toast } from '../utils/toast';

export function useBackupPrompt(allTrades: Trade[], brokerAccounts: BrokerAccount[]) {
  const [weeklyBackupDue, setWeeklyBackupDue] = useState(false);
  const [isBackingUpDrive, setIsBackingUpDrive] = useState(false);

  useEffect(() => {
    setWeeklyBackupDue(isWeeklyBackupDue(allTrades.length));
  }, [allTrades.length]);

  const handleGoogleDriveBackup = async () => {
    const backupState = getWeeklyBackupState();
    if (!backupState.googleClientId) {
      const res = downloadPortableTradeLogCSV(allTrades, brokerAccounts);
      setWeeklyBackupDue(false);
      window.open('https://drive.google.com/drive/my-drive', '_blank', 'noopener,noreferrer');
      toast.success(`Downloaded ${res.filename} (${res.count} trades) & opened Google Drive — drop it into Drive!`);
      return;
    }
    setIsBackingUpDrive(true);
    try {
      const res = await uploadTradeLogsToGoogleDrive(allTrades, brokerAccounts);
      setWeeklyBackupDue(false);
      toast.success(`Weekly backup uploaded to Google Drive (${res.count} trades)!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Google Drive upload failed.');
    } finally {
      setIsBackingUpDrive(false);
    }
  };

  const handleDownloadCsvBackup = () => {
    const res = downloadPortableTradeLogCSV(allTrades, brokerAccounts);
    setWeeklyBackupDue(false);
    toast.success(`Saved ${res.count} trade logs (${res.filename})!`);
  };

  const handleSnoozeBackup = (days = 2) => {
    snoozeWeeklyBackup(days);
    setWeeklyBackupDue(false);
  };

  return {
    weeklyBackupDue,
    isBackingUpDrive,
    handleGoogleDriveBackup,
    handleDownloadCsvBackup,
    handleSnoozeBackup,
  };
}
