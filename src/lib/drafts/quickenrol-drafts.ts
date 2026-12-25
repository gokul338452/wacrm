/**
 * QuickEnrol Education customer wording (Malayalam + English).
 *
 * The one source for the starter automation and flow templates, the review
 * cards on the Flows and Broadcasts pages, and the Daily updates page. A
 * template only pre-fills the builder: what an admin saves starts OFF, and
 * nothing here can send by itself. See docs/quickenrol-drafts.md.
 *
 * Content rules: UG/PG courses only, no job promise, no fees or dates. The
 * welcome is in WELCOME_TEXT only. No other message greets, uses an honorific,
 * or (apart from AFTER_NAME_TEXT) uses the person's name.
 */

import type { FlowTemplate } from "@/lib/flows/templates";

export const WELCOME_TEXT =
  "Welcome to QuickEnrol Education! Online & Distance UG/PG admission support.";

export const ASK_NAME_TEXT = "Name ഒന്ന് പറയാമോ?";

/**
 * Flows only: `collect_input` saves the typed name as `vars.name`. The
 * automation engine has no typed-reply step, so there it would render blank.
 */
export const AFTER_NAME_TEXT =
  "{{vars.name}}, check ചെയ്തിട്ട് reply തരാം. Brochure-ഉം details-ഉം share ചെയ്ത് തരാം.";

export const FOLLOW_UP_4H_TEXT =
  "Course സംബന്ധിച്ച് എന്തെങ്കിലും doubt ഉണ്ടോ? Qualification / course details പറഞ്ഞാൽ admission details check ചെയ്ത് പറയാം.";

export const FOLLOW_UP_NEXT_DAY_TEXT =
  "Admission details / fee details അറിയണമെങ്കിൽ course name പറയൂ. Official university portal-ൽ നിന്ന് confirm ചെയ്ത details share ചെയ്യാം.";

export const OUT_OF_OFFICE_TEXT =
  "Message kitti, nanni. Ippol office time alla. Working hours-il counsellor reply cheyyum. Course-um qualification-um ivide ayachu vekkamo?";

export const LEAD_QUALIFIER_TEXT =
  "Course details parayam. 1) Qualification enthaanu? 2) Ethu course aanu vendathu? 3) Online aano Distance aano prefer cheyyunnathu?";

export const FEE_FOLLOW_UP_TEXT =
  "Fee details counsellor confirm cheythittundu. Ningalkku discuss cheyyan suitable time eppozhanu? Call cheyyamo?";

export const ADMISSION_REMINDER_TEXT =
  "Admission formalities pending aanu. Documents ready aano? Enthenkilum doubt undenkil counsellor help cheyyum.";

/** Filled in per lead on the Daily updates page. */
export const UNIVERSITY_UPDATE_TEXT =
  "{university}-yile {course} course-ne kurichulla puthiya vivarangal njangalude counsellor paranju tharum. Ariyaan thalparyam undo?\n\n" +
  "Our counsellor can share the latest update about {course} at {university}. Would you like to know more?";

/**
 * The welcome chat as a flow, which waits for the typed name, then sends the
 * two PDFs in public/assets. Cloned as
 * `flows.status = "draft"`; it runs only after an admin activates it.
 */
export const WELCOME_ENQUIRY_NODES: FlowTemplate["nodes"] = [
  { node_key: "start", node_type: "start", config: { next_node_key: "welcome" } },
  { node_key: "welcome", node_type: "send_message", config: { text: WELCOME_TEXT, next_node_key: "ask_name" } },
  {
    node_key: "ask_name",
    node_type: "collect_input",
    config: { prompt_text: ASK_NAME_TEXT, var_key: "name", next_node_key: "brochure" },
  },
  { node_key: "brochure", node_type: "send_message", config: { text: AFTER_NAME_TEXT, next_node_key: "brochure_pdf" } },
  {
    node_key: "brochure_pdf",
    node_type: "send_media",
    config: {
      media_type: "document",
      media_url: "https://quickenrol-crm.vercel.app/assets/quickenrol-brochure.pdf",
      filename: "Quickenrol Brochure.pdf",
      next_node_key: "report_pdf",
    },
  },
  {
    node_key: "report_pdf",
    node_type: "send_media",
    config: {
      media_type: "document",
      media_url: "https://quickenrol-crm.vercel.app/assets/quickenrol-university-assessment-report.pdf",
      filename: "Quickenrol University Assessment Report.pdf",
      next_node_key: "handoff",
    },
  },
  {
    node_key: "handoff",
    node_type: "handoff",
    config: {
      note: "New enquiry. The name is in the chat. The brochure and university assessment report PDFs were shared by the flow. A person handles payment and documents.",
    },
  },
];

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

/** Every message a customer would read in a flow, in order. */
function flowMessages(nodes: FlowTemplate["nodes"]): string[] {
  return nodes.flatMap((n) => {
    const c = n.config as { prompt_text?: string; text?: string };
    return c.prompt_text ?? c.text ?? [];
  });
}

/** The drafts as one list per page, with every message a student would read. */
export function draftsFor(page: "flows" | "broadcasts"): { slug: string; name: string; messages: string[] }[] {
  if (page === "broadcasts") return MESSAGE_DRAFTS.map((d) => ({ slug: d.slug, name: d.name, messages: [d.text] }));
  return [
    { slug: "welcome", name: "QuickEnrol welcome / enquiry (draft)", messages: flowMessages(WELCOME_ENQUIRY_NODES) },
    { slug: "follow_up", name: "QuickEnrol no-reply follow-ups (draft)", messages: [FOLLOW_UP_4H_TEXT, FOLLOW_UP_NEXT_DAY_TEXT] },
    { slug: COURSE_ENQUIRY_FLOW_DRAFT.slug, name: COURSE_ENQUIRY_FLOW_DRAFT.name, messages: flowMessages(COURSE_ENQUIRY_FLOW_DRAFT.nodes) },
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
