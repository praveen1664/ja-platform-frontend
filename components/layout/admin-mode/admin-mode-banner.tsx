"use client";

import { useTransition } from "react";
import { disableAdminMode } from "@/app/actions/admin-mode";

/** Persistent top banner shown while admin mode is active. */
export function AdminModeBanner() {
  const [pending, startTransition] = useTransition();
  return (
    <div className="w-full bg-amber-500 px-4 py-2 text-center text-sm font-medium text-amber-950">
      Admin mode active — elevated access.{" "}
      <button
        disabled={pending}
        onClick={() => startTransition(() => disableAdminMode())}
        className="underline underline-offset-2 hover:no-underline disabled:opacity-50"
      >
        Exit
      </button>
    </div>
  );
}
