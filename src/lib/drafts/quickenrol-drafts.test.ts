import { describe, expect, it } from "vitest";
import { validateStepsForActivation } from "@/lib/automations/validate";
import { AUTOMATION_TEMPLATES } from "@/lib/automations/templates";
import { listFlowTemplates } from "@/lib/flows/templates";
import { validateFlowForActivation } from "@/lib/flows/validate";
import { BROCHURE_CATALOG } from "./brochure-catalog";
import {
  AFTER_NAME_TEXT,
  AI_AGENT_DRAFT,
  ASK_NAME_TEXT,
  CONVERTED_AUDIENCE_TEXT,
  COURSE_ENQUIRY_FLOW_DRAFT,
  MESSAGE_DRAFTS,
  NON_RESPONDING_AUDIENCE_TEXT,
  PENDING_AUDIENCE_TEXT,
  WELCOME_TEXT,
  draftsFor,
} from "./quickenrol-drafts";

/** Text in a node config, without the internal ids. */
const strings = (v: unknown): string[] =>
  typeof v === "string"
    ? [v]
    : v && typeof v === "object"
      ? Object.entries(v).flatMap(([k, x]) => (/_key$|_id$/.test(k) ? [] : strings(x)))
      : [];

const automationText = Object.values(AUTOMATION_TEMPLATES).flatMap((x) =>
  x.steps.filter((st) => st.step_type === "send_message").map((st) => (st.step_config as { text: string }).text),
);
const flowText = [...listFlowTemplates(), COURSE_ENQUIRY_FLOW_DRAFT].flatMap((x) =>
  x.nodes.filter((n) => n.node_type !== "handoff").flatMap((n) => strings(n.config)),
);
/** Every message a customer could read, from every template and draft. */
const messages = [...automationText, ...flowText, ...MESSAGE_DRAFTS.map((d) => d.text), CONVERTED_AUDIENCE_TEXT, PENDING_AUDIENCE_TEXT, NON_RESPONDING_AUDIENCE_TEXT];

describe("QuickEnrol drafts", () => {
  it("are all inactive", () => {
    expect(COURSE_ENQUIRY_FLOW_DRAFT.status).toBe("draft");
    expect(COURSE_ENQUIRY_FLOW_DRAFT.trigger_type).toBe("manual");
    for (const d of MESSAGE_DRAFTS) {
      expect(d.is_active).toBe(false);
      expect(d.status).toBe("draft");
    }
    expect(AI_AGENT_DRAFT.is_active).toBe(false);
    expect(AI_AGENT_DRAFT.auto_reply_enabled).toBe(false);
  });

  it("send the approved welcome / enquiry chat word for word", () => {
    const flow = listFlowTemplates().find((x) => x.slug === "lead_capture")!;
    expect(flow.nodes.map((n) => n.node_type)).toEqual([
      "start", "send_message", "collect_input", "send_message", "send_media", "send_media", "handoff",
    ]);
    expect(draftsFor("flows")[0].messages).toEqual([
      "Welcome to QuickEnrol Education! Online & Distance UG/PG admission support.",
      "Name ഒന്ന് പറയാമോ?",
      "{{vars.name}}, check ചെയ്തിട്ട് reply തരാം. Brochure-ഉം details-ഉം share ചെയ്ത് തരാം.",
    ]);
    expect(flow.nodes.filter((n) => n.node_type === "send_media").map((n) => n.config)).toEqual([
      {
        media_type: "document",
        media_url: "https://quickenrol-crm.vercel.app/assets/quickenrol-brochure.pdf",
        filename: "Quickenrol Brochure.pdf",
        next_node_key: "report_pdf",
      },
      {
        media_type: "document",
        media_url: "https://quickenrol-crm.vercel.app/assets/quickenrol-university-assessment-report.pdf",
        filename: "Quickenrol University Assessment Report.pdf",
        next_node_key: "handoff",
      },
    ]);
    expect(JSON.stringify(flow.nodes)).not.toMatch(/portal/i);
  });

  it("time the follow-ups at 4 hours and the next day, inside the 24-hour window", () => {
    expect(AUTOMATION_TEMPLATES.follow_up_reminder.steps.map((x) => x.step_config)).toEqual([
      { amount: 4, unit: "hours" },
      { text: "Course സംബന്ധിച്ച് എന്തെങ്കിലും doubt ഉണ്ടോ? Qualification / course details പറഞ്ഞാൽ admission details check ചെയ്ത് പറയാം." },
      { amount: 19, unit: "hours" },
      { text: "Admission details / fee details അറിയണമെങ്കിൽ course name പറയൂ. Official university portal-ൽ നിന്ന് confirm ചെയ്ത details share ചെയ്യാം." },
    ]);
  });

  it("never greet or use an honorific, and welcome only in the first message", () => {
    expect(messages.length).toBeGreaterThan(20);
    for (const m of messages) {
      expect(m).not.toMatch(/\b(namaskaram|hi|hello|hey|dear|sir|madam|thangal)\b|നമസ്കാരം|താങ്കൾ/i);
      if (m !== WELCOME_TEXT) expect(m).not.toMatch(/welcome|swagatham/i);
    }
  });

  it("use the name once, and never in an automation, which cannot collect it", () => {
    expect(new Set(messages.filter((m) => /\{\{?\s*(vars\.)?name/.test(m)))).toEqual(new Set([AFTER_NAME_TEXT]));
    expect(automationText.join()).not.toContain("{{");
  });

  it("have a valid structure for an admin to build from", () => {
    const issues = validateFlowForActivation(
      { ...COURSE_ENQUIRY_FLOW_DRAFT, trigger_config: {} },
      COURSE_ENQUIRY_FLOW_DRAFT.nodes.map((n) => ({
        ...n,
        config: n.config as Record<string, unknown>,
      })),
    );
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
    for (const x of Object.values(AUTOMATION_TEMPLATES)) {
      expect(validateStepsForActivation(x.steps.map((st) => ({ step_type: st.step_type, step_config: { ...st.step_config } })))).toEqual([]);
    }
    for (const x of listFlowTemplates()) {
      const found = validateFlowForActivation({ ...x, trigger_config: { ...x.trigger_config } }, x.nodes.map((n) => ({ ...n, config: n.config as Record<string, unknown> })));
      expect(found.filter((i) => i.severity === "error")).toEqual([]);
    }
  });

  it("make no job promise and quote no fee or date", () => {
    expect(messages.join("\n")).not.toMatch(/\bjob|placement|salary|guarantee/i);
    // "1) 2) 3)" number the Lead Qualifier questions.
    expect(messages.join("\n").replace(/\b[123]\) /g, "")).not.toMatch(/\d|₹|\$/);
  });

  it("show on the Flows and Broadcasts pages", () => {
    expect([...draftsFor("flows"), ...draftsFor("broadcasts")].map((d) => d.slug)).toEqual([
      "welcome", "follow_up", "quickenrol_course_enquiry", "fee_follow_up", "admission_reminder", "university_update",
    ]);
    expect(draftsFor("flows")[2].messages).toHaveLength(4);
  });

  it("keep the AI guardrails", () => {
    for (const word of ["Aadhaar", "bank", "OTP", "job", "payment", "documents", "anger"]) {
      expect(AI_AGENT_DRAFT.system_prompt).toContain(word);
    }
  });

  it("give the AI the approved counsellor rules", () => {
    const prompt = AI_AGENT_DRAFT.system_prompt.replace(/\s+/g, " ");
    for (const rule of [
      'First message only: "Welcome to QuickEnrol Education!"',
      `"${ASK_NAME_TEXT}"`,
      "use the name once only",
      "never repeat the name in every message",
      "Never use Hi / Namaskaram / sir / madam / താങ്കൾ / dear",
      "Never mention official portal / website source to the student.",
      "send the actual brochure PDF file as a WhatsApp document attachment",
      "NEVER send a Google Drive link or any download link to the student.",
      "ask one question about that SAME course only: qualification, or the next step",
      "Never ask whether the student wants to look at another course",
      "Share exactly those figures",
      "never quote a fee when no fetched fee context is given — then say check ചെയ്തിട്ട് reply തരാം",
      "Dates/deadlines/offers: never invent; counsellor will confirm.",
    ]) {
      expect(prompt).toContain(rule);
    }
    expect(prompt).not.toContain("counsellor will confirm the exact fee");
    expect(prompt).not.toMatch(/https?:|drive\.google/i);
  });

  it("limit the AI to the 7 universities in the brochure catalog", () => {
    const list = AI_AGENT_DRAFT.system_prompt.replace(/\s+/g, " ").match(/online courses only\): (.*?)\. /)![1];
    expect(list.split(", ")).toEqual(Object.keys(BROCHURE_CATALOG));
  });
});
