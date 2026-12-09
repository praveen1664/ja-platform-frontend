import NextAuth from "next-auth";
import { buildAuthConfig } from "./auth.config";
import { loadOIDCConfig } from "@/lib/agent-config";
import { refreshAccessToken } from "@/lib/token-refresh";

export const { handlers, auth } = NextAuth(async () => ({
  ...buildAuthConfig(await loadOIDCConfig()),
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async jwt({ token, account, user }) {
      // Initial sign in - store OAuth tokens and user info from profile callback
      if (account && user) {
        return {
          ...token,
          // User info from the Authentik profile callback
          name: user.name,
          email: user.email,
          picture: user.image,
          groups: user.groups || [],
          // OAuth tokens
          accessToken: account.access_token,
          idToken: account.id_token,
          refreshToken: account.refresh_token,
          expiresAt: account.expires_at ? account.expires_at * 1000 : Date.now() + 3600 * 1000,
        };
      }

      // Return previous token if the access token has not expired yet
      if (token.expiresAt && Date.now() < token.expiresAt) {
        return token;
      }

      // Access token has expired, try to refresh it
      return await refreshAccessToken(token);
    },
    async session({ session, token }) {
      // Handle token refresh errors
      if (token.error === "RefreshAccessTokenError") {
        session.error = "RefreshAccessTokenError";
      }

      // Send user info to the client
      if (session.user) {
        if (token.name) session.user.name = token.name as string;
        if (token.email) session.user.email = token.email as string;
        if (token.picture) session.user.image = token.picture as string;
        if (token.groups) session.user.groups = token.groups;
      }

      // Send tokens to the client
      if (typeof token.accessToken === "string") {
        session.accessToken = token.accessToken;
      }
      if (typeof token.idToken === "string") {
        session.idToken = token.idToken;
      }

      return session;
    },
  },
}));
