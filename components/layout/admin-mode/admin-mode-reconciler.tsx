"use client";

import { useEffect, useRef } from "react";
import { disableAdminMode } from "@/app/actions/admin-mode";

/**
 * Clears a stale admin-mode cookie. Rendered by the layout only when the cookie
 * is set but the caller's tier is "none" (e.g. an admin role was revoked).
 * Cookies cannot be mutated during render, so this defers to a server action on
 * mount. Renders nothing.
 */
export function AdminModeReconciler() {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void disableAdminMode();
  }, []);
  return null;
}
