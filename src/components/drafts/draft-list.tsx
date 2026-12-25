'use client';

import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/copy-text';
import { draftsFor } from '@/lib/drafts/quickenrol-drafts';

/** Wording to review. The action button stays disabled: nothing on these cards can send or activate. */
export function DraftList({ page }: { page: 'flows' | 'broadcasts' }) {
  return (
    <section aria-label="QuickEnrol drafts" className="space-y-3">
      <div><h2 className="text-base font-semibold">QuickEnrol drafts</h2>
        <p className="mt-1 text-sm text-muted-foreground">Inactive, WhatsApp not connected. These are for review only and cannot be sent from here.</p></div>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{draftsFor(page).map((d) => (
        <li key={d.slug} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold">{d.name}</h3><Badge variant="outline" className="shrink-0">Draft, inactive</Badge></div>
          <div className="flex-1 space-y-3 text-sm text-muted-foreground">{d.messages.map((m) => <p key={m} className="whitespace-pre-wrap">{m}</p>)}</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={async () => { if (await copyText(d.messages.join('\n\n'))) toast.success('Text copied'); else toast.error('Could not copy. Select the text and copy it.'); }}><Copy /> Copy text</Button>
            <Button size="sm" disabled title="Inactive, WhatsApp not connected">{page === 'flows' ? 'Activate' : 'Send'}</Button>
          </div>
        </li>
      ))}</ul>
    </section>
  );
}
