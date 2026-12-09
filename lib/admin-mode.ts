import { cookies } from "next/headers";

/** httpOnly cookie that opts a session into admin mode. Server-mutated only. */
export const ADMIN_MODE_COOKIE = "jas_admin_mode";

/** Whether the admin-mode opt-in cookie is currently set to "true". */
export async function isAdminModeActive(): Promise<boolean> {
  const store = await cookies();
  return store.get(ADMIN_MODE_COOKIE)?.value === "true";
}
