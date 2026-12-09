"use client";

import { signIn, getProviders } from "next-auth/react";
import { useEffect } from "react";

export function AutoSignIn({ port }: { port: number }) {
  useEffect(() => {
    getProviders().then((providers) => {
      if (providers) {
        const first = Object.values(providers)[0];
        if (first) {
          signIn(first.id, { callbackUrl: `/cli/auth?port=${port}&fresh=1` });
        }
      }
    });
  }, [port]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p>Redirecting to authentication...</p>
    </div>
  );
}
