import { useEffect, useState } from 'react';

/** Belirli aralıklarla yenilenen "şimdi": geri sayım ve "başlamasına 5 dk" gibi etiketler için */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
