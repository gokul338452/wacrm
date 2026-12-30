// Indian numbers are stored as ten digits, all others as "+" and the full number, so the two never mix.

export interface Country { code: string; name: string; /** Digits after the country code. */ min: number; max: number }
/** In the order staff see them: India, the Gulf, then the rest by name. */
export const COUNTRIES: Country[] = [
  { code: '91', name: 'India', min: 10, max: 10 },
  { code: '971', name: 'UAE', min: 8, max: 9 },
  { code: '966', name: 'Saudi Arabia', min: 9, max: 9 },
  { code: '974', name: 'Qatar', min: 8, max: 8 },
  { code: '965', name: 'Kuwait', min: 8, max: 8 },
  { code: '968', name: 'Oman', min: 8, max: 8 },
  { code: '973', name: 'Bahrain', min: 8, max: 8 },
  { code: '61', name: 'Australia', min: 9, max: 9 },
  { code: '49', name: 'Germany', min: 7, max: 11 },
  { code: '353', name: 'Ireland', min: 7, max: 9 },
  { code: '39', name: 'Italy', min: 6, max: 11 },
  { code: '60', name: 'Malaysia', min: 8, max: 10 },
  { code: '960', name: 'Maldives', min: 7, max: 7 },
  { code: '64', name: 'New Zealand', min: 8, max: 10 },
  { code: '65', name: 'Singapore', min: 8, max: 8 },
  { code: '44', name: 'UK', min: 9, max: 10 },
  { code: '1', name: 'USA / Canada', min: 10, max: 10 },
];
export const INDIA = '91';
/** Any country that is not in the list. The number is then typed in full, starting with +. */
export const OTHER = 'other';
export const PHONE_HELP = 'Enter a valid phone number. For a number outside India, choose the country first.';

/** Digits, with a "+" in front when a country code was given as + or 00. Spaces, dashes and hidden marks go. */
function compact(raw: string): string {
  const s = raw.replace(/[^\d+]/g, '');
  const d = s.replace(/\D/g, '');
  if (s.startsWith('+')) return `+${d}`;
  return d.startsWith('00') ? `+${d.slice(2)}` : d;
}
const countryOf = (digits: string) => COUNTRIES.find((c) => digits.startsWith(c.code));
const indian = (d: string) => (/^[6-9]\d{9}$/.test(d) ? d : null);

/** The number as it is stored, or null when it is not valid: "9876543210" for India, "+971501234567" for others. */
export function cleanPhone(raw: string): string | null {
  const s = compact(raw);
  if (!s.startsWith('+')) {
    if (s.length === 12 && s.startsWith(INDIA)) return indian(s.slice(2));
    return indian(s.length === 11 && s.startsWith('0') ? s.slice(1) : s);
  }
  const d = s.slice(1);
  const c = countryOf(d);
  if (!c) return /^[1-9]\d{7,14}$/.test(d) ? `+${d}` : null;
  // People write +971 (0)50. The 0 is only for calls inside that country, except in Italy.
  const rest = c.code === '39' ? d.slice(2) : d.slice(c.code.length).replace(/^0+/, '');
  if (c.code === INDIA) return indian(rest);
  return rest.length >= c.min && rest.length <= c.max ? `+${c.code}${rest}` : null;
}

/** The full number with its country code and no "+", for call and WhatsApp links. */
export function dialNumber(phone: string): string {
  const s = compact(phone);
  if (s.startsWith('+')) return s.slice(1);
  return s.length === 10 ? `${INDIA}${s}` : s;
}

/** Splits a number into the country to show and the rest. A number without + or 00 is Indian. */
export function splitPhone(raw: string): { country: string; number: string } {
  const s = compact(raw);
  if (!s.startsWith('+')) return { country: INDIA, number: raw };
  const c = countryOf(s.slice(1));
  return c ? { country: c.code, number: s.slice(1 + c.code.length) } : { country: OTHER, number: raw };
}
/** Puts them back together. A number typed in full, with + or 00, keeps its own country code. */
export function joinPhone(country: string, number: string): string {
  if (!number.trim() || country === INDIA || compact(number).startsWith('+')) return number;
  return country === OTHER ? `+${number}` : `+${country}${number}`;
}

/** What to look for when someone searches a number: +91, 00, a leading 0, spaces and dashes do not count. */
function phoneQueries(raw: string): string[] | null {
  if (!/\d/.test(raw) || /\p{L}/u.test(raw)) return null;
  const s = compact(raw);
  const d = s.replace('+', '');
  if (!d) return null;
  if (d.length > 10) return [d.slice(-10)];
  if (s.startsWith('+91')) return [d.slice(2)];
  if (d.startsWith('0')) return [d.slice(1)];
  // "91 98765" may be a country code or the start of a number, so try both until ten digits are there.
  return d.startsWith(INDIA) && d.length > 2 && d.length < 10 ? [d, d.slice(2)] : [d];
}
/** Whether any of the numbers is the one searched for, however either is written. */
export function matchesPhone(phones: (string | null)[], query: string): boolean {
  const wanted = phoneQueries(query);
  return !!wanted && phones.some((p) => {
    const s = compact(p ?? '');
    const d = s.replace('+', '');
    const abroad = s.startsWith('+') && !d.startsWith(INDIA);
    return !!d && wanted.some((w) => (!abroad && d.length > 10 ? d.slice(-10) : d).includes(w));
  });
}
