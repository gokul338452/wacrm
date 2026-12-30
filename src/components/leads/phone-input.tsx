'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { COUNTRIES, INDIA, OTHER, joinPhone, splitPhone } from '@/lib/leads/phone';
import { Pick } from './fields';

/** Country and number side by side. `value` and `onChange` carry the whole number. */
export function PhoneInput({ label, value, onChange }: { label: string; value: string; onChange: (phone: string) => void }) {
  const [part, setPart] = useState(() => splitPhone(value));
  const update = (country: string, number: string) => {
    // A pasted "+971 50 123 4567" picks its own country.
    const typed = splitPhone(number);
    const next = typed.country === INDIA && !/^\s*(\+|00)/.test(number) ? { country, number } : typed;
    setPart(next);
    onChange(joinPhone(next.country, next.number));
  };
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex min-w-0 gap-2">
        <Pick aria-label="Country" className="w-36 shrink-0" value={part.country} onChange={(e) => update(e.target.value, part.number)}>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{`${c.name} +${c.code}`}</option>)}
          <option value={OTHER}>Other country</option>
        </Pick>
        <Input aria-label="Phone number" className="min-w-0 flex-1" type="tel" inputMode="tel" autoComplete="off" value={part.number} onChange={(e) => update(part.country, e.target.value)}
          placeholder={part.country === INDIA ? '10-digit number' : part.country === OTHER ? '+ country code and number' : 'Number'} />
      </div>
    </div>
  );
}
