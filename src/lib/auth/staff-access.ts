import { canEditSettings, type AccountRole } from "./roles";

/** Pages only the owner and admins may open. Staff never see them. */
export const ADMIN_ONLY_PATHS = [
  "/inbox",
  "/contacts",
  "/pipelines",
  "/broadcasts",
  "/automations",
  "/flows",
  "/agents",
] as const;

export function isAdminOnlyPath(pathname: string): boolean {
  return ADMIN_ONLY_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/** Unknown role counts as staff, so admin pages never flash while loading. */
export function canOpenPath(role: AccountRole | null, pathname: string): boolean {
  return !isAdminOnlyPath(pathname) || (!!role && canEditSettings(role));
}
