import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApplyForm } from '@/components/leads/apply-form';
import { FORMS, isFormKind } from '@/lib/leads/forms';

type Props = { params: Promise<{ kind: string; token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  // The address holds the student's private token, so it is never passed on to other sites.
  return { title: { absolute: isFormKind(kind) ? `${FORMS[kind].title} | QuickEnrol` : 'QuickEnrol' }, referrer: 'no-referrer' };
}

/** Public form for a student. Needs no sign-in: the token in the address is the key. */
export default async function ApplyPage({ params }: Props) {
  const { kind, token } = await params;
  if (!isFormKind(kind)) notFound();
  return <ApplyForm kind={kind} token={token} />;
}
