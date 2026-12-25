import { describe, expect, it } from "vitest";
import { canOpenPath } from "./staff-access";

describe("canOpenPath", () => {
  it("keeps staff out of admin pages and their sub-pages", () => {
    for (const role of ["agent", "viewer", null] as const) {
      expect(canOpenPath(role, "/automations")).toBe(false);
      expect(canOpenPath(role, "/flows/1/runs")).toBe(false);
      expect(canOpenPath(role, "/broadcasts/new")).toBe(false);
      expect(canOpenPath(role, "/agents")).toBe(false);
      expect(canOpenPath(role, "/inbox")).toBe(false);
      expect(canOpenPath(role, "/contacts")).toBe(false);
      expect(canOpenPath(role, "/leads")).toBe(true);
      expect(canOpenPath(role, "/follow-ups")).toBe(true);
      expect(canOpenPath(role, "/pipelines")).toBe(true);
      expect(canOpenPath(role, "/activity")).toBe(true);
    }
  });
  it("lets the owner and admins in", () => {
    expect(canOpenPath("owner", "/automations")).toBe(true);
    expect(canOpenPath("admin", "/broadcasts/new")).toBe(true);
  });
});
