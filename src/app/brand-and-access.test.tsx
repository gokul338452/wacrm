import { readFileSync } from 'node:fs';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import en from '../../messages/en.json';
import es from '../../messages/es.json';
import ko from '../../messages/ko.json';
import pt from '../../messages/pt.json';

const auth = { accountRole: 'admin' as string | null, profile: { full_name: 'Sample Staff' }, profileLoading: false, user: { id: 'me' }, defaultCurrency: 'INR' };
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/use-leads', () => ({ useLeads: () => ({ leads: [], failed: false, reload: () => {}, sources: [], reasons: [], staff: [], isAdmin: false }) }));
vi.mock('@/hooks/use-realtime', () => ({ useRealtime: () => {} }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({}), useSearchParams: () => new URLSearchParams(), usePathname: () => '/' }));
vi.mock('@/components/leads/recent-activity', () => ({ RecentActivity: () => null, seeAll: '' }));
vi.mock('@/components/leads/today-card', () => ({ TodayCard: () => null }));
vi.mock('@/components/dashboard/overview-header', () => ({ OverviewHeader: () => <h2>WhatsApp area</h2> }));

import DashboardPage from './(dashboard)/dashboard/page';
import LoginPage from './(auth)/login/page';
import { SidebarBrand } from '@/components/brand/quickenrol-logo';

const html = (el: ReactElement) => renderToStaticMarkup(<NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Kolkata">{el}</NextIntlClientProvider>);
const dashboardAs = (role: string | null, full_name = 'Sample Staff') => { Object.assign(auth, { accountRole: role, profile: { full_name } }); return html(<DashboardPage />); };

describe('dashboard', () => {
  it('shows the WhatsApp area at the bottom to the owner and admins only', () => {
    for (const r of ['owner', 'admin']) {
      const page = dashboardAs(r);
      expect(page.indexOf('WhatsApp area')).toBeGreaterThan(page.indexOf('Admissions by person'));
    }
    for (const r of ['agent', 'viewer', 'staff', null]) expect(dashboardAs(r)).not.toContain('WhatsApp area');
  });
  it('greets staff by name and admins as Gokul', () => {
    expect(dashboardAs('agent')).toContain('>Hi, Sample Staff</h1>');
    expect(dashboardAs('admin', 'Sample Manager')).toContain('>Hi, Gokul</h1>');
    expect(dashboardAs('owner')).toContain('>Hi, Gokul</h1>');
    expect(dashboardAs('agent', '')).toContain('>Hi</h1>');
  });
});

describe('Q Control CRM to Quickenrol name', () => {
  it('shows one sign-in form with the logo, name and number, and no role choice', () => {
    const page = html(<LoginPage />);
    for (const s of ['Q Control CRM to Quickenrol', '+91 70128 84378', 'quickenrol-mark.png']) expect(page).toContain(s);
    expect(page).not.toMatch(/quickenrol education/i);
    expect(page.match(/<form/g)).toHaveLength(1);
    expect(page.match(/type="submit"/g)).toHaveLength(1);
    expect(page).not.toMatch(/\b(admin|staff|agent|owner)\b|role="(tab|radio|switch)"|type="radio"|<select/i);
    expect(html(<SidebarBrand />)).toContain('Q Control CRM to Quickenrol');
  });
  it('leaves no old CRM name in any language', () => {
    for (const m of [en, es, ko, pt]) expect(JSON.stringify(m)).not.toMatch(/wacrm|quickenrol crm|quickenrol education|crm template|plantilla de crm|modelo de crm|CRM 템플릿/i);
  });
  it('names the invited position in every language', () => {
    for (const m of [en, es, ko, pt]) {
      for (const text of [m.Settings.invite.whatsappMessage, m.Settings.invite.preview, m.JoinPage.invitedTo]) {
        expect(text).toContain('Q Control CRM to Quickenrol');
        expect(text).toContain('{role}');
      }
      expect(Object.keys(m.Settings.positions).sort()).toEqual(['admin', 'agent', 'owner', 'viewer']);
    }
    expect(en.Settings.positions.agent).toBe('Staff (Agent)');
  });
});

describe('sign-up email', () => {
  const src = readFileSync('supabase/functions/auth-mail/index.ts', 'utf8').replace(/^import .*createClient.*$/m, '');
  const js = ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const { compose, joinToken } = new Function('Deno', 'createClient', `${js}; return { compose, joinToken };`)({ serve: () => {} }, () => ({}));
  const back = (next: string) => `https://quickenrol-crm.vercel.app/auth/callback?next=${encodeURIComponent(next)}`;
  const row = (action: string) => ({ action, token: '123456', token_hash: 'sample', redirect_to: back('/join/sample') });

  it('names the CRM and the invited position', () => {
    const mail = compose(row('signup'), 'Staff (Agent)');
    expect(mail.subject).toBe('You are invited to join Q Control CRM to Quickenrol as Staff (Agent)');
    expect(mail.text).toContain('You are invited to join Q Control CRM to Quickenrol as Staff (Agent).');
    for (const a of ['signup', 'invite', 'recovery', 'magiclink', 'email_change', 'reauthentication']) {
      const m = compose(row(a));
      expect(m.subject).toContain('Q Control CRM to Quickenrol');
      expect(m.subject + m.html + m.text).not.toMatch(/quickenrol crm/i);
    }
  });
  it('finds the invitation only in this site’s own join link', () => {
    expect(joinToken(back('/join/sample'))).toBe('sample');
    expect(joinToken(back('/dashboard'))).toBeNull();
    expect(joinToken('https://example.com/auth/callback?next=/join/sample')).toBeNull();
    expect(joinToken(null)).toBeNull();
  });
});
