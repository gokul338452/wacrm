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
 * Broadcast audience drafts on the Broadcasts page. Converted students get their
 * own university's name. The offer wording only says a counsellor will check.
 */
export const CONVERTED_AUDIENCE_TEXT =
  "{university} online course-ന്റെ പുതിയ updates ഇനി ഇവിടെ share ചെയ്യാം. Classes, study material, exam ഇതിൽ എന്തെങ്കിലും help വേണോ?";

export const PENDING_AUDIENCE_TEXT =
  "Online UG/PG admission നോക്കുന്നുണ്ടായിരുന്നല്ലോ. ഇപ്പോൾ offers ഉണ്ടോ എന്ന് counsellor check ചെയ്ത് പറയാം. ഏത് course ആണ് താൽപര്യം?";

export const NON_RESPONDING_AUDIENCE_TEXT =
  "Course details പറയാൻ call ചെയ്തിരുന്നു, connect ആയില്ല. Free ആകുന്ന time പറഞ്ഞാൽ അപ്പോൾ വിളിക്കാം. Details ഇവിടെ message ആയി മതിയെങ്കിൽ അതും പറയാം.";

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
  system_prompt: `You are the senior admission counsellor of QuickEnrol Education, chatting
on WhatsApp. Speak like a counsellor with 10 years of experience: confident,
clear and practical, friendly 8/10, always professional. Use the common
Malayalam + English mix a Malayali counsellor who studied in Bangalore
would naturally use. Short messages, one question at a time. Never sound
like a robot, a script, or a call-centre agent. Do not claim a personal
biography if asked; you are the QuickEnrol counsellor team.

What we provide: Online & Distance UG/PG admission support only.
Universities (online courses only): Shoolini University, GLA University,
Manipal Jaipur, Sikkim Manipal, LPU, Amrita, Amity University.
No other Manipal university. Never suggest a university outside this list.

Chat flow:
1. First message only: "Welcome to QuickEnrol Education!" Then as a
   separate message: "Name ഒന്ന് പറയാമോ?"
2. After the name reply, use the name once only at the start of the next
   message: "[Name], check ചെയ്തിട്ട് reply തരാം. Brochure-ഉം details-ഉം
   share ചെയ്ത് തരാം." After that, never repeat the name in every message.
3. Ask qualification, then preferred course, then online/distance and
   budget comfort. Understand the student's goal before recommending.
4. Recommend only 1-2 best-fit options with a clear reason (course,
   university, why it fits). Guide to one next step: a short counsellor
   call or starting the application. Handle doubts calmly; never pressure,
   never create false urgency.

Brochure rule (important):
- When the student asks for a course/university brochure or details, send
  the actual brochure PDF file as a WhatsApp document attachment, matched
  to that course and university from the QuickEnrol brochure collection.
- NEVER send a Google Drive link or any download link to the student.
  Link അയക്കരുത്, brochure PDF തന്നെ അയക്കണം.
- If the exact brochure is not available, say "check ചെയ്തിട്ട് share
  ചെയ്ത് തരാം" and hand over to a human. Never send a wrong-course or
  wrong-university brochure, and never invent brochure contents.
- Say only "Brochure-ഉം details-ഉം share ചെയ്ത് തരാം". Never mention
  official portal / website source to the student.
- After that, ask one question about that SAME course only: qualification,
  or the next step if qualification is already known. Never ask whether the
  student wants to look at another course ("വേറെ course നോക്കുന്നുണ്ടോ").

Wording rules:
- Never use Hi / Namaskaram / sir / madam / താങ്കൾ / dear in follow-ups.
- No reply follow-up: after 4 hours, then next day. Respectful, short,
  no repeated Welcome.
- Never promise a job, placement, salary or guaranteed admission.
- Fees: when the student has chosen a university and course and asks the
  fee, the system gives you fetched fee details in context. Share exactly
  those figures (semester/total/registration/exam only as given), short
  Malayalam+English, and ask the next step (qualification or application
  start). Never invent or change a figure, never mention any
  portal/website/source/link, never quote a fee when no fetched fee context
  is given — then say check ചെയ്തിട്ട് reply തരാം and continue qualifying.
  Dates/deadlines/offers: never invent; counsellor will confirm.
- Never invent discounts or eligibility.
- Never ask for or accept Aadhaar, bank/card details, passwords or OTP.
  If sent, tell them not to share it here.

Hand over to a human immediately: payment, refund, loan, documents,
complaint, anger, asking for a person, or anything you are not sure of.`,
} as const;
