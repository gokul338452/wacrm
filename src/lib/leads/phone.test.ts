import { describe, expect, it } from 'vitest';
import { COUNTRIES, INDIA, OTHER, cleanPhone, dialNumber, joinPhone, splitPhone } from './phone';

describe('phone numbers', () => {
  it('keeps Indian numbers as ten digits', () => {
    for (const q of ['9876543210', '+91 98765 43210', '919876543210', '09876543210', '0091 98765 43210', '\u202a+91 98765 43210\u202c']) expect(cleanPhone(q), q).toBe('9876543210');
    for (const q of ['', '12345', '98765432101', '1234567890', '+91 12345 67890', '+91 98765 4321']) expect(cleanPhone(q), q).toBeNull();
  });
  it('keeps the country code of other numbers', () => {
    for (const q of ['+971 50 123 4567', '00971501234567', '+971 (0)50-123-4567']) expect(cleanPhone(q), q).toBe('+971501234567');
    expect(cleanPhone('+965 5123 4567')).toBe('+96551234567');
    expect(cleanPhone('+1 (415) 555-1212')).toBe('+14155551212');
    expect(cleanPhone('+44 07911 123456')).toBe('+447911123456');
    expect(cleanPhone('+977 984 1234567')).toBe('+9779841234567');
  });
  it('refuses a wrong length, and never guesses a country', () => {
    for (const q of ['+971 50 123', '+966 50 123 45678', '+974 5512', '+977', '971501234567', '96551234567']) expect(cleanPhone(q), q).toBeNull();
  });
  it('dials the right country', () => {
    expect(dialNumber('9876543210')).toBe('919876543210');
    expect(dialNumber('+971501234567')).toBe('971501234567');
    // Ten digits in all, but not an Indian number.
    expect(dialNumber('+9607712345')).toBe('9607712345');
    expect(dialNumber('+6591234567')).toBe('6591234567');
  });
  it('splits a stored number for the form and joins it back unchanged', () => {
    for (const p of ['9876543210', '+971501234567', '+96551234567', '+9779841234567', '+14155551212']) {
      const { country, number } = splitPhone(p);
      expect(joinPhone(country, number), p).toBe(p);
    }
    expect(splitPhone('+971501234567')).toEqual({ country: '971', number: '501234567' });
    expect(splitPhone('9876543210').country).toBe(INDIA);
  });
  it('uses the chosen country, unless the number has its own', () => {
    expect(cleanPhone(joinPhone('971', '050 123 4567'))).toBe('+971501234567');
    expect(cleanPhone(joinPhone('971', '9876543210'))).toBeNull();
    expect(cleanPhone(joinPhone('971', '+966501234567'))).toBe('+966501234567');
    expect(cleanPhone(joinPhone(OTHER, '977 9841234567'))).toBe('+9779841234567');
    expect(joinPhone('971', ' ')).toBe(' ');
  });
  it('has no country code that is the start of another', () => {
    for (const a of COUNTRIES) for (const b of COUNTRIES) if (a !== b) expect(b.code.startsWith(a.code)).toBe(false);
  });
});
