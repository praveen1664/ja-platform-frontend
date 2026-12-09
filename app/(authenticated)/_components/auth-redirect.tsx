"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function AuthRedirect() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const fullPath = searchParams.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname;
    const callbackUrl = encodeURIComponent(fullPath);
    router.replace(`/auth/signin?callbackUrl=${callbackUrl}`);
  }, [pathname, searchParams, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <p className="text-sm text-gray-600">Redirecting to sign in...</p>
      </div>
    </div>
  );
}
