const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const LONG_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatMonth(ym: string, style: 'short' | 'long' = 'short'): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  if (!y || Number.isNaN(idx) || idx < 0 || idx > 11) return ym;
  return `${(style === 'long' ? LONG_MONTHS : SHORT_MONTHS)[idx]} ${y}`;
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

const AVATAR_TONES = [
  'bg-teal-50 text-teal-800 ring-teal-200/70',
  'bg-sky-50 text-sky-800 ring-sky-200/70',
  'bg-amber-50 text-amber-800 ring-amber-200/70',
  'bg-rose-50 text-rose-800 ring-rose-200/70',
  'bg-indigo-50 text-indigo-800 ring-indigo-200/70',
  'bg-emerald-50 text-emerald-800 ring-emerald-200/70',
];

export function getAvatarTone(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}
