/**
 * Backup Due Hook
 * Keeps the shell's backup nudge in sync with exports made in the settings
 * drawer and with the calendar day rolling over.
 */

import { useEffect, useState } from 'react';
import {
  BACKUP_CHANGED_EVENT,
  backupStatus,
  readLastBackup,
  type BackupStatus,
} from '../utils/backup';

/** Current backup status, refreshed on export, storage events, and each minute. */
export function useBackupDue(): BackupStatus {
  const [status, setStatus] = useState<BackupStatus>(() => backupStatus(readLastBackup()));

  useEffect(() => {
    const refresh = (): void => setStatus(backupStatus(readLastBackup()));
    window.addEventListener(BACKUP_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    const id = window.setInterval(refresh, 60_000);
    return () => {
      window.removeEventListener(BACKUP_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
      window.clearInterval(id);
    };
  }, []);

  return status;
}
