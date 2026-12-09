"use client";

import { SessionProvider as NextAuthSessionProvider, signIn, useSession } from "next-auth/react";
import { ReactNode, useEffect } from "react";
import { Session } from "next-auth";

interface SessionProviderProps {
  children: ReactNode;
  session?: Session | null;
}

/**
 * Handles session refresh errors by forcing re-authentication.
 * Based on: https://next-auth.js.org/tutorials/refresh-token-rotation#client-side
 */
function SessionErrorHandler() {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.error === "RefreshAccessTokenError") {
      // Force sign in to resolve the error
      signIn();
    }
  }, [session]);

  return null;
}

export function SessionProvider({ children, session }: SessionProviderProps) {
  return (
    <NextAuthSessionProvider
      session={session}
      refetchInterval={5 * 60}
      refetchOnWindowFocus={false}
    >
      <SessionErrorHandler />
      {children}
    </NextAuthSessionProvider>
  );
}
