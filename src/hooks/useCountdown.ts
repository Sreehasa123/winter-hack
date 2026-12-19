import { useEffect, useState } from 'react';

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  isPast: boolean;
}

export function useCountdown(targetIsoDate: string): CountdownParts {
  const compute = (): CountdownParts => {
    const target = new Date(`${targetIsoDate}T18:00:00`).getTime();
    const diff = target - Date.now();
    if (Number.isNaN(target) || diff <= 0) {
      return { days: 0, hours: 0, minutes: 0, isPast: true };
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    return { days, hours, minutes, isPast: false };
  };

  const [parts, setParts] = useState<CountdownParts>(compute);

  useEffect(() => {
    setParts(compute());
    const timer = window.setInterval(() => setParts(compute()), 30_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetIsoDate]);

  return parts;
}
