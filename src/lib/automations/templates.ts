import type {
  AutomationStepConfig,
  AutomationStepType,
  AutomationTriggerConfig,
  AutomationTriggerType,
} from '@/types'
import { getT } from '@/lib/i18n/translate'
import {
  ASK_NAME_TEXT,
  FOLLOW_UP_4H_TEXT,
  FOLLOW_UP_NEXT_DAY_TEXT,
  LEAD_QUALIFIER_TEXT,
  OUT_OF_OFFICE_TEXT,
  WELCOME_TEXT,
} from '@/lib/drafts/quickenrol-drafts'

export type TemplateSlug =
  | 'welcome_message'
  | 'out_of_office'
  | 'lead_qualifier'
  | 'follow_up_reminder'

export interface TemplateStepSeed {
  step_type: AutomationStepType
  step_config: AutomationStepConfig
  branch?: 'yes' | 'no' | null
  /** Index (within this seed list) of the Condition parent, if nested. */
  parent_index?: number | null
}

export interface AutomationTemplateDefinition {
  slug: TemplateSlug
  name: string
  description: string
  trigger_type: AutomationTriggerType
  trigger_config: AutomationTriggerConfig
  steps: TemplateStepSeed[]
}

const t = getT('StarterAutomations')

/** Comma-separated keyword list from the catalogue → trimmed array. */
function keywords(key: string): string[] {
  return t(key)
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
}

export const AUTOMATION_TEMPLATES: Record<TemplateSlug, AutomationTemplateDefinition> = {
  welcome_message: {
    slug: 'welcome_message',
    name: t('welcome_message.name'),
    description: t('welcome_message.description'),
    // first_inbound_message (added in PR #33) catches both brand-new
    // contacts AND manually-added/imported contacts on their first-ever
    // reply, which is what a user setting up a "welcome" automation
    // almost always wants. new_contact_created would miss the
    // manually-imported case.
    trigger_type: 'first_inbound_message',
    trigger_config: {},
    steps: [
      { step_type: 'send_message', step_config: { text: WELCOME_TEXT } },
      { step_type: 'send_message', step_config: { text: ASK_NAME_TEXT } },
      // No step can wait for a typed name, so a person carries on from here.
      // The Welcome / Enquiry flow is the version that collects the replies.
      { step_type: 'assign_conversation', step_config: { mode: 'round_robin' } },
    ],
  },
  out_of_office: {
    slug: 'out_of_office',
    name: t('out_of_office.name'),
    description: t('out_of_office.description'),
    trigger_type: 'new_message_received',
    trigger_config: {},
    steps: [
      {
        step_type: 'condition',
        step_config: {
          subject: 'time_of_day',
          operand: '18:00-09:00',
        },
      },
      {
        step_type: 'send_message',
        step_config: {
          text: OUT_OF_OFFICE_TEXT,
        },
        parent_index: 0,
        branch: 'yes',
      },
    ],
  },
  lead_qualifier: {
    slug: 'lead_qualifier',
    name: t('lead_qualifier.name'),
    description: t('lead_qualifier.description'),
    trigger_type: 'keyword_match',
    trigger_config: {
      keywords: keywords('lead_qualifier.keywords'),
      match_type: 'contains',
    },
    steps: [
      {
        step_type: 'send_message',
        step_config: {
          text: LEAD_QUALIFIER_TEXT,
        },
      },
      {
        step_type: 'wait',
        step_config: { amount: 10, unit: 'minutes' },
      },
      {
        step_type: 'assign_conversation',
        step_config: { mode: 'round_robin' },
      },
    ],
  },
  follow_up_reminder: {
    slug: 'follow_up_reminder',
    name: t('follow_up_reminder.name'),
    description: t('follow_up_reminder.description'),
    // Waits are plain timers: the engine cannot stop them when the customer
    // replies. 4h + 19h keeps the second message inside WhatsApp's 24-hour
    // window, after which free text is refused.
    trigger_type: 'first_inbound_message',
    trigger_config: {},
    steps: [
      { step_type: 'wait', step_config: { amount: 4, unit: 'hours' } },
      { step_type: 'send_message', step_config: { text: FOLLOW_UP_4H_TEXT } },
      { step_type: 'wait', step_config: { amount: 19, unit: 'hours' } },
      { step_type: 'send_message', step_config: { text: FOLLOW_UP_NEXT_DAY_TEXT } },
    ],
  },
}

export function getTemplate(slug: string): AutomationTemplateDefinition | null {
  return AUTOMATION_TEMPLATES[slug as TemplateSlug] ?? null
}
