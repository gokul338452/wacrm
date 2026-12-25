/**
 * QuickEnrol Education message drafts (Malayalam + English).
 *
 * Shown for review on the Flows and Broadcasts pages, and used as the wording
 * on the Daily updates page. No engine, route or seed script reads it, so none
 * of it can be sent by accident. Every draft is inactive. An admin reviews the wording and creates the real
 * automation, flow, template or AI prompt by hand. See docs/quickenrol-drafts.md.
 *
 * Content rules: UG/PG courses only, no job promise, no fees or dates.
 */

import type { AutomationTriggerType, SendMessageStepConfig } from "@/types";
import type { FlowTemplate } from "@/lib/flows/templates";

export const WELCOME_TEXT =
  "Namaskaram, QuickEnrol-ilekku swagatham. Ethu course aanu nokkunnathu? UG / PG?\n\n" +
  "Hello, welcome to QuickEnrol. Which course are you looking for? UG / PG?";

export const FEE_FOLLOW_UP_TEXT =
  "Fee details counsellor confirm cheyyum. Ningalkku suitable time eppozhanu?\n\n" +
  "Our counsellor will confirm the fee details. What time suits you?";

export const ADMISSION_REMINDER_TEXT =
  "Admission formalities pending aanu. Documents ready aano? Counsellor help cheyyum.\n\n" +
  "Your admission formalities are pending. Are your documents ready? Our counsellor will help you.";

/** Filled in per lead on the Daily updates page. */
export const UNIVERSITY_UPDATE_TEXT =
  "Namaskaram {name}, {university}-yile {course} course-ne kurichulla puthiya vivarangal njangalude counsellor paranju tharum. Ariyaan thalparyam undo?\n\n" +
  "Hello {name}, our counsellor can share the latest update about {course} at {university}. Would you like to know more?";

/** Automation draft: `automations.is_active` stays false. */
export const WELCOME_AUTOMATION_DRAFT: {
  name: string;
  is_active: false;
  trigger_type: AutomationTriggerType;
  trigger_config: Record<string, never>;
  steps: { step_type: "send_message"; step_config: SendMessageStepConfig }[];
} = {
  name: "QuickEnrol welcome (draft)",
  is_active: false,
  trigger_type: "first_inbound_message",
  trigger_config: {},
  steps: [{ step_type: "send_message", step_config: { text: WELCOME_TEXT } }],
};

/** Flow draft: `flows.status` stays "draft"; the manual trigger never self-starts. */
export const COURSE_ENQUIRY_FLOW_DRAFT: FlowTemplate & { status: "draft" } = {
  slug: "quickenrol_course_enquiry",
  name: "QuickEnrol course enquiry (draft)",
  description: "Asks qualification, preferred course and study mode, then hands over to a counsellor.",
  icon: "UserPlus",
  status: "draft",
  trigger_type: "manual",
  trigger_config: {},
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "ask_qualification" },
    },
    {
      node_key: "ask_qualification",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Ningalude qualification enthanu? (Plus Two / Degree)\n\nWhat is your qualification? (Plus Two / Degree)",
        var_key: "qualification",
        next_node_key: "ask_course",
      },
    },
    {
      node_key: "ask_course",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Ethu UG / PG course aanu thalparyam?\n\nWhich UG / PG course do you prefer?",
        var_key: "course",
        next_node_key: "ask_mode",
      },
    },
    {
      node_key: "ask_mode",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Online aano distance aano vendathu?\n\nDo you prefer online or distance?",
        var_key: "study_mode",
        next_node_key: "confirm",
      },
    },
    {
      node_key: "confirm",
      node_type: "send_message",
      config: {
        text:
          "Nanni. Eligibility-yum fees-um njangalude counsellor confirm cheyyum.\n\n" +
          "Thank you. Our counsellor will confirm your eligibility and fees.",
        next_node_key: "handoff",
      },
    },
    {
      node_key: "handoff",
      node_type: "handoff",
      config: {
        note:
          "Course enquiry. Qualification: {{vars.qualification}}. Course: {{vars.course}}. Mode: {{vars.study_mode}}. Confirm eligibility and fees.",
      },
    },
  ],
};

/**
 * Text drafts. The fee follow-up needs an approved WhatsApp template before it
 * could ever become a broadcast, so it holds no audience or schedule.
 */
export const MESSAGE_DRAFTS = [
  {
    slug: "fee_follow_up",
    kind: "broadcast",
    name: "QuickEnrol fee follow-up (draft)",
    status: "draft",
    is_active: false,
    text: FEE_FOLLOW_UP_TEXT,
  },
  {
    slug: "admission_reminder",
    kind: "reminder",
    name: "QuickEnrol admission reminder (draft)",
    status: "draft",
    is_active: false,
    text: ADMISSION_REMINDER_TEXT,
  },
  {
    slug: "university_update",
    kind: "broadcast",
    name: "QuickEnrol university update (draft)",
    status: "draft",
    is_active: false,
    text: UNIVERSITY_UPDATE_TEXT,
  },
] as const;

/** The drafts as one list per page, with every message a student would read. */
export function draftsFor(page: "flows" | "broadcasts"): { slug: string; name: string; messages: string[] }[] {
  if (page === "broadcasts") return MESSAGE_DRAFTS.map((d) => ({ slug: d.slug, name: d.name, messages: [d.text] }));
  const flowText = COURSE_ENQUIRY_FLOW_DRAFT.nodes.flatMap((n) => {
    const c = n.config as { prompt_text?: string; text?: string };
    return c.prompt_text ?? c.text ?? [];
  });
  return [
    { slug: "welcome", name: WELCOME_AUTOMATION_DRAFT.name, messages: [WELCOME_TEXT] },
    { slug: COURSE_ENQUIRY_FLOW_DRAFT.slug, name: COURSE_ENQUIRY_FLOW_DRAFT.name, messages: flowText },
  ];
}

/** AI agent draft: both switches in `ai_configs` stay off. */
export const AI_AGENT_DRAFT = {
  name: "QuickEnrol AI agent (draft)",
  is_active: false,
  auto_reply_enabled: false,
  system_prompt: `You are the enquiry assistant for QuickEnrol Education.
Reply in the customer's language: Malayalam (Malayalam script or Manglish) or English. Keep replies short and polite.

What you do:
- Help with UG and PG course enquiries only.
- Ask for qualification, preferred course, and online or distance.
- Say that a human counsellor will confirm eligibility and fees.

Never:
- Promise or suggest a guaranteed job, placement, salary or admission.
- State a fee, discount, date or deadline. The counsellor confirms these.
- Ask for or accept Aadhaar, bank or card details, passwords or OTPs. If the customer sends any, tell them not to share it here.

Hand over to a human immediately when:
- The customer mentions payment, refunds or loans.
- The customer asks about or sends documents.
- The customer is angry, upset or complaining.
- The customer asks for a person, or you are not sure of the answer.`,
} as const;
