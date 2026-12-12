import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
export function RequestNotice({ message, onRetry, retryAt = 0, busy = false }: { message: string; onRetry?: () => void; retryAt?: number; busy?: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setNow(Date.now()); if (retryAt <= Date.now()) return; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [retryAt]);
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));
  return <div className="request-notice" role="alert"><p>{message}</p>{onRetry && <button type="button" className="play-chip" aria-label="Retry simulation" disabled={busy || remaining > 0} onClick={onRetry}><RotateCcw size={18} aria-hidden="true" />{remaining ? `Retry in ${remaining}s` : 'Retry'}</button>}</div>;
}
