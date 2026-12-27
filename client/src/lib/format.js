export const LETTERS = ['ক', 'খ', 'গ', 'ঘ'];
const bn = (v) => String(v ?? '').replace(/-/g, '−').replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const en = (v) => String(v ?? '').replace(/-/g, '−');
const bnOrdinal = (n) => (n === 1 ? '১ম' : n === 2 ? '২য়' : n === 3 ? '৩য়' : n === 4 ? '৪র্থ' : n === 6 ? '৬ষ্ঠ' : n <= 10 ? `${bn(n)}ম` : `${bn(n)}তম`);
const enOrdinal = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

// Every number and date on screen goes through one of these. Dates are always Bangladesh time.
function make(locale, n, ordinal) {
  const fmt = (o) => new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Dhaka', ...o });
  const day = fmt({ day: 'numeric', month: 'long' }), week = fmt({ weekday: 'long' }), short = fmt({ weekday: locale === 'bn-BD' ? 'narrow' : 'short' });
  const full = fmt({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const at = (key) => new Date(`${key}T12:00:00+06:00`);
  return {
    n, ordinal,
    letters: locale === 'bn-BD' ? LETTERS : ['A', 'B', 'C', 'D'],
    clock: (sec) => {
      const s = Math.max(0, Math.round(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), two = (x) => String(x).padStart(2, '0');
      return n(h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`);
    },
    dayName: (key) => day.format(at(key)), weekName: (key) => week.format(at(key)), weekShort: (key) => short.format(at(key)),
    dateTime: (d) => full.format(new Date(d)),
  };
}
export const formatters = { bn: make('bn-BD', bn, bnOrdinal), en: make('en-GB', en, enOrdinal) };
