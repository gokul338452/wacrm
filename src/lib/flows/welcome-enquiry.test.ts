import { beforeEach, expect, it, vi } from "vitest";
import type { FakeTables } from "./fake-db.test-helper";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  sent: [] as string[],
}));

vi.mock("./admin-client", async () => {
  const { createFakeDb } = await import("./fake-db.test-helper");
  return { supabaseAdmin: () => createFakeDb(h.tables as FakeTables, new Set()) };
});
vi.mock("./meta-send", () => ({
  engineSendText: async ({ text }: { text: string }) => {
    h.sent.push(text);
    return { whatsapp_message_id: `wamid.${h.sent.length}` };
  },
  engineSendMedia: async ({ kind, link, filename }: { kind: string; link: string; filename?: string }) => {
    h.sent.push(`${kind}|${link}|${filename}`);
    return { whatsapp_message_id: `wamid.${h.sent.length}` };
  },
}));

import { AFTER_NAME_TEXT, ASK_NAME_TEXT, WELCOME_TEXT } from "@/lib/drafts/quickenrol-drafts";
import { dispatchInboundToFlows } from "./engine";
import { getFlowTemplate } from "./templates";

function setup(status: "draft" | "active") {
  const t = getFlowTemplate("lead_capture")!;
  h.sent = [];
  h.tables = {
    flows: [{
      id: "f1", account_id: "a1", user_id: "u1", status, trigger_type: t.trigger_type,
      trigger_config: t.trigger_config, entry_node_id: t.entry_node_id, fallback_policy: {}, created_at: "2026-01-01T00:00:00Z",
    }],
    flow_nodes: t.nodes.map((n) => ({ flow_id: "f1", ...n })),
    flow_runs: [],
    flow_run_events: [],
    messages: [],
    conversations: [{ id: "cv1", account_id: "a1", status: "open" }],
  };
}

let n = 0;
const say = (text: string, first = false) =>
  dispatchInboundToFlows({
    accountId: "a1", userId: "u1", contactId: "c1", conversationId: "cv1",
    message: { kind: "text", text, meta_message_id: `m-${++n}` }, isFirstInboundMessage: first,
  });

beforeEach(() => { n = 0; });

it("waits for the name, uses it once, sends both PDFs, and ends with a counsellor", async () => {
  setup("active");
  await say("MBA details?", true);
  expect(h.sent).toEqual([WELCOME_TEXT, ASK_NAME_TEXT]);
  await say("Anu");
  expect(h.sent.slice(2)).toEqual([
    AFTER_NAME_TEXT.replace("{{vars.name}}", "Anu"),
    "document|https://quickenrol-crm.vercel.app/assets/quickenrol-brochure.pdf|Quickenrol Brochure.pdf",
    "document|https://quickenrol-crm.vercel.app/assets/quickenrol-university-assessment-report.pdf|Quickenrol University Assessment Report.pdf",
  ]);
  expect(h.sent.join("\n").match(/Anu/g)).toHaveLength(1);
  expect(h.tables.flow_runs[0]).toMatchObject({ status: "handed_off" });
  expect(h.tables.conversations[0]).toMatchObject({ status: "pending" });
});

it("sends nothing while it is a draft", async () => {
  setup("draft");
  await say("MBA details?", true);
  expect(h.sent).toEqual([]);
  expect(h.tables.flow_runs).toEqual([]);
});
