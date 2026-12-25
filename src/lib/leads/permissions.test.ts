import { describe, expect, it } from 'vitest';
import { canAddLead, canAssignLeads, canDeleteLeadForever, canRestoreLead, canSeeWhatsAppDashboard, canTrashLead, greetingFor } from './permissions';

const UNKNOWN = [null, undefined, '', 'staff', 'superadmin', 'Owner'];
const mine = { created_by: 'me', assigned_to: 'me', deleted_at: null, disabled: false };

describe('lead permissions', () => {
  it('lets staff and admins add leads, and only admins assign them', () => {
    for (const r of ['owner', 'admin', 'agent']) expect(canAddLead(r)).toBe(true);
    for (const r of ['viewer', ...UNKNOWN]) expect(canAddLead(r)).toBe(false);
    expect(['owner', 'admin', 'agent', 'viewer'].map(canAssignLeads)).toEqual([true, true, false, false]);
  });
  it('lets staff trash only a lead they added', () => {
    expect(canTrashLead('agent', 'me', mine)).toBe(true);
    expect(canTrashLead('agent', 'me', { ...mine, created_by: 'other' })).toBe(false);
    expect(canTrashLead('agent', 'me', { ...mine, created_by: null })).toBe(false);
    expect(canTrashLead('agent', 'me', { ...mine, assigned_to: 'other' })).toBe(false);
    expect(canTrashLead('agent', 'me', { ...mine, deleted_at: '2026-12-25' })).toBe(false);
    expect(canTrashLead('agent', null, { created_by: null, assigned_to: null })).toBe(false);
  });
  it('lets the owner and admins trash any lead', () => {
    for (const r of ['owner', 'admin']) for (const created_by of ['me', 'other', null]) expect(canTrashLead(r, 'me', { ...mine, created_by })).toBe(true);
  });
  it('keeps restore, permanent delete and the WhatsApp area for the owner and admins', () => {
    for (const can of [canRestoreLead, canDeleteLeadForever, canSeeWhatsAppDashboard]) {
      expect(can('owner')).toBe(true);
      expect(can('admin')).toBe(true);
      for (const r of ['agent', 'viewer', ...UNKNOWN]) expect(can(r)).toBe(false);
    }
  });
  it('gives an unknown role or a viewer nothing', () => {
    for (const r of ['viewer', ...UNKNOWN]) expect(canTrashLead(r, 'me', mine)).toBe(false);
  });
});

describe('dashboard greeting', () => {
  it('greets staff by their own full name', () => {
    expect(greetingFor('agent', ' Sample  Staff ')).toBe('Hi, Sample Staff');
  });
  it('always greets the owner and admins as Gokul', () => {
    for (const name of ['Gokul', 'Sample Manager', '', null]) for (const r of ['owner', 'admin']) expect(greetingFor(r, name)).toBe('Hi, Gokul');
  });
  it('says only Hi when a name is missing, and never calls an unknown role Gokul', () => {
    expect(greetingFor('agent', '  ')).toBe('Hi');
    expect(greetingFor('agent', null)).toBe('Hi');
    expect(greetingFor(null, null)).toBe('Hi');
  });
});
