import {useEffect, useState} from 'react';

export function OfflineStatus() {
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && !navigator.onLine
  );

  useEffect(() => {
    const updateStatus = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-white/15 bg-[#151516]/95 px-4 py-2 text-xs font-medium text-[#f2c6d4] shadow-xl backdrop-blur-md"
    >
      <span aria-hidden="true" className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-[#f2c6d4] align-middle" />
      You’re offline · Built-in media only
    </div>
  );
}
