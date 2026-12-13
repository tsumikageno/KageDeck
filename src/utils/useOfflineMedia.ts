import { useCallback, useEffect, useState } from 'react';
import {
  downloadOfflineMedia,
  getOfflineMediaEntries,
  removeOfflineMedia,
  type OfflineMediaDescriptor,
  type OfflineMediaEntry,
} from '../utils/offlineMedia';

export function useOfflineMedia() {
  const [entries, setEntries] = useState<OfflineMediaEntry[]>([]);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [progressById, setProgressById] = useState<Record<string, number | null>>({});
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setEntries(await getOfflineMediaEntries());
    } catch {
      setError('Unable to read Nook offline storage in this browser.');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const handleFocus = () => void refresh();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refresh]);

  const download = useCallback(async (item: OfflineMediaDescriptor) => {
    setError(null);
    setBusyIds((current) => new Set(current).add(item.id));
    setProgressById((current) => ({ ...current, [item.id]: 0 }));
    try {
      await downloadOfflineMedia(item, (progress) => {
        setProgressById((current) => ({ ...current, [item.id]: progress }));
      });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to download this media.');
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
      setProgressById((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });
    }
  }, [refresh]);

  const remove = useCallback(async (item: Pick<OfflineMediaDescriptor, 'id' | 'url'>) => {
    setError(null);
    setBusyIds((current) => new Set(current).add(item.id));
    try {
      await removeOfflineMedia(item.url);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove this offline media.');
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  }, [refresh]);

  return {
    entries,
    busyIds,
    progressById,
    error,
    refresh,
    download,
    remove,
    storageBytes: entries.reduce((total, entry) => total + entry.sizeBytes, 0),
  };
}
