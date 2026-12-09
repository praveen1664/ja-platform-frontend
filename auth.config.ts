import type { NextAuthConfig } from "next-auth";
import { createAuthentikProvider } from "@/lib/providers";
import type { OIDCConfig } from "@/lib/agent-config";

export function buildAuthConfig(oidc: OIDCConfig): NextAuthConfig {
  return {
    providers: [createAuthentikProvider(oidc)],
    pages: {
      signIn: "/auth/signin",
    },
  };
}
