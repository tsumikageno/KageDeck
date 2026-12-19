import { useEffect, useState } from 'react';
import { parseNookIptvCatalog, type PresetTvChannel } from './tvAndMovies';

export interface TvCatalogState {
  channels: PresetTvChannel[];
  error: string | null;
}

export function useTvCatalog(): TvCatalogState {
  const [channels, setChannels] = useState<PresetTvChannel[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    void fetch('/nook-english.json', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return parseNookIptvCatalog(await response.json());
      })
      .then((catalog) => {
        setChannels(catalog);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          `Could not load the English IPTV catalog: ${
            reason instanceof Error ? reason.message : 'Unexpected response.'
          }`
        );
      });

    return () => controller.abort();
  }, []);

  return { channels, error };
}
