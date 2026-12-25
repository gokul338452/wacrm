import { describe, expect, it } from "vitest";
import { validateStepsForActivation } from "@/lib/automations/validate";
import { AUTOMATION_TEMPLATES } from "@/lib/automations/templates";
import { listFlowTemplates } from "@/lib/flows/templates";
import { validateFlowForActivation } from "@/lib/flows/validate";
import {
  ADMISSION_REMINDER_TEXT,
  AI_AGENT_DRAFT,
  COURSE_ENQUIRY_FLOW_DRAFT,
  FEE_FOLLOW_UP_TEXT,
  MESSAGE_DRAFTS,
  WELCOME_AUTOMATION_DRAFT,
  WELCOME_TEXT,
} from "./quickenrol-drafts";

const customerText = [
  WELCOME_TEXT,
  FEE_FOLLOW_UP_TEXT,
  ADMISSION_REMINDER_TEXT,
  JSON.stringify(COURSE_ENQUIRY_FLOW_DRAFT.nodes),
].join("\n");

describe("QuickEnrol drafts", () => {
  it("are all inactive", () => {
    expect(WELCOME_AUTOMATION_DRAFT.is_active).toBe(false);
    expect(COURSE_ENQUIRY_FLOW_DRAFT.status).toBe("draft");
    expect(COURSE_ENQUIRY_FLOW_DRAFT.trigger_type).toBe("manual");
    for (const d of MESSAGE_DRAFTS) {
      expect(d.is_active).toBe(false);
      expect(d.status).toBe("draft");
    }
    expect(AI_AGENT_DRAFT.is_active).toBe(false);
    expect(AI_AGENT_DRAFT.auto_reply_enabled).toBe(false);
  });

  it("are not offered in the one-click template galleries", () => {
    const names = [
      ...Object.values(AUTOMATION_TEMPLATES).map((x) => x.name),
      ...listFlowTemplates().map((x) => x.name),
    ];
    expect(names.filter((n) => n.includes("QuickEnrol"))).toEqual([]);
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
    expect(
      validateStepsForActivation(
        WELCOME_AUTOMATION_DRAFT.steps.map((s) => ({
          step_type: s.step_type,
          step_config: { ...s.step_config },
        })),
      ),
    ).toEqual([]);
  });

  it("make no job promise and quote no fee or date", () => {
    expect(customerText).not.toMatch(/\bjob|placement|salary|guarantee/i);
    expect(customerText).not.toMatch(/\d|₹/);
  });

  it("keep the AI guardrails", () => {
    for (const word of ["Aadhaar", "bank", "OTP", "job", "payment", "documents", "angry"]) {
      expect(AI_AGENT_DRAFT.system_prompt).toContain(word);
    }
  });
});
