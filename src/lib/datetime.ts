import { useEffect, useState } from 'react';
import type { Lang } from './i18n';

export interface LiveDateTimeSnapshot {
  now: Date;
  isoDate: string;
  time24: string;
  dateLabel: string;
  timeLabel: string;
  fullStamp: string;
}

export function formatLiveDateTime(date: Date, lang: Lang = 'en'): LiveDateTimeSnapshot {
  const locale = lang === 'si' ? 'si-LK' : lang === 'ta' ? 'ta-LK' : 'en-LK';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  const secs = String(date.getSeconds()).padStart(2, '0');

  const isoDate = `${year}-${month}-${day}`;
  const time24 = `${hours}:${mins}:${secs}`;

  let dateLabel = isoDate;
  let timeLabel = time24;

  try {
    dateLabel = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(date);
    timeLabel = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    // fallback to ISO formats
  }

  return {
    now: date,
    isoDate,
    time24,
    dateLabel,
    timeLabel,
    fullStamp: `${isoDate} ${time24}`,
  };
}

export function useLiveDateTime(lang: Lang = 'en'): LiveDateTimeSnapshot {
  const [snapshot, setSnapshot] = useState<LiveDateTimeSnapshot>(() => formatLiveDateTime(new Date(), lang));

  useEffect(() => {
    setSnapshot(formatLiveDateTime(new Date(), lang));
    const id = window.setInterval(() => {
      setSnapshot(formatLiveDateTime(new Date(), lang));
    }, 1000);
    return () => window.clearInterval(id);
  }, [lang]);

  return snapshot;
}
