import Authentik from "next-auth/providers/authentik";
import type { OIDCConfig } from "@/lib/agent-config";

/**
 * Build the Authentik provider from config fetched at request time.
 *
 * A factory rather than a module-level const on purpose: reading `process.env` at
 * module load is what breaks under `next dev`, where `instrumentation.ts` runs in a
 * different worker from the request handlers and its env writes never arrive.
 */
export const createAuthentikProvider = (config: OIDCConfig) =>
  Authentik({
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    issuer: config.issuer,
    authorization: {
      params: {
        scope: "openid profile email groups offline_access",
      },
    },
    profile(profile) {
      return {
        id: profile.sub,
        name: profile.name,
        email: profile.email,
        image: profile.picture,
        groups: profile.groups || [],
      };
    },
  });
