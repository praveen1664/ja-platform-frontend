"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ADMIN_MODE_COOKIE } from "@/lib/admin-mode";

/** Opt the current session into admin mode by setting the httpOnly cookie. */
export async function enableAdminMode(): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_MODE_COOKIE, "true", {
    httpOnly: true,
    // secure over HTTPS in prod; relaxed for local http dev/e2e.
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  revalidatePath("/", "layout");
}

/** Clear admin mode by deleting the cookie. */
export async function disableAdminMode(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_MODE_COOKIE);
  revalidatePath("/", "layout");
}
