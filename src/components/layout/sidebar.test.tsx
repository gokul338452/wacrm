import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AccountRole } from "@/lib/auth/roles";
import { Sidebar } from "./sidebar";

let role: AccountRole | null = null;

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/hooks/use-total-unread", () => ({ useTotalUnread: () => 0 }));
vi.mock("@/hooks/use-unread-notifications", () => ({ useUnreadNotifications: () => 0 }));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ profile: null, profileLoading: false, account: null, accountRole: role, signOut: () => {} }),
}));

const html = (r: AccountRole | null) => {
  role = r;
  return renderToStaticMarkup(<Sidebar />);
};

describe("Sidebar AI Agents link", () => {
  it("shows for the owner and admins only", () => {
    for (const r of ["owner", "admin"] as const) expect(html(r)).toContain('href="/agents"');
    for (const r of ["agent", "viewer", null] as const) {
      expect(html(r)).not.toContain('href="/agents"');
      expect(html(r)).toContain('href="/leads"');
    }
  });
});
