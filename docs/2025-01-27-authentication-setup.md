# Authentication Setup with NextAuth.js and Authentik

This document describes the authentication implementation using NextAuth.js
(Auth.js) with the Authentik OIDC provider.

> Originally written for Okta (2025-01-27) and updated when the app moved to
> Authentik. Okta is no longer wired into this frontend — `auth.config.ts`
> registers the Authentik provider only.

## Overview

Authentication uses NextAuth.js v5 (Auth.js) with Authentik as the OIDC
provider. The implementation follows Next.js 16 App Router patterns and
includes:

- Server-side authentication configuration
- Client-side session management
- Protected routes via middleware
- Sign-in/sign-out UI in the navbar
- Custom sign-in page
- A browser-based auth page used by the `jas` CLI

## Architecture

### Key files

1. **`auth.ts`** — main authentication configuration
   - JWT session strategy, 30-day `maxAge`
   - `jwt` / `session` callbacks that carry `accessToken`, `idToken` and `groups`
   - `refreshAccessToken`, which posts `grant_type=refresh_token` to the
     Authentik token endpoint derived from the issuer
     (`<base>/application/o/token/`)
2. **`auth.config.ts`** — registers the providers array; Authentik only
3. **`lib/providers/authentik.ts`** — the provider itself: client id, secret,
   issuer, scopes `openid profile email groups offline_access`, and a `profile`
   callback mapping `sub`/`name`/`email`/`picture`/`groups`
4. **`instrumentation.ts`** — startup hook that loads OIDC config from the JAS
   API (see "How config is loaded")
5. **`app/api/auth/[...nextauth]/route.ts`** — the Auth.js route handlers
6. **`components/auth/session-provider.tsx`** — client wrapper for
   `SessionProvider`
7. **`app/(public)/auth/signin/page.tsx`** — custom sign-in page
8. **`app/(public)/cli/auth/`** — CLI auth page and its `auto-sign-in` client
   component
9. **`app/(authenticated)/layout.tsx`** — the route guard (see "Protecting
   Routes")

## How config is loaded

> Updated 2026-08-03 (JA-3080). This section previously described
> `instrumentation.ts` assigning `process.env.AUTHENTIK_*`, with the values also
> set as real env in dev. Neither is true any more.

`lib/agent-config.ts` is the single loader for `GET /api/v1/agent/config`,
authenticated with `JAS_SERVICE_API_KEY`. It memoises the in-flight promise for
the lifetime of the process and fails closed — a missing service key, a non-2xx,
or any empty OIDC field throws rather than yielding a half-configured provider.

`auth.ts` uses next-auth's async config form, `NextAuth(async () => …)`, so
`createAuthentikProvider()` is called with that config **at request time**.
`instrumentation.ts` still runs at startup and still retries up to 10 times before
throwing, but only to warm the cache and fail the boot loudly.

There are **no `AUTHENTIK_*` environment variables**, in dev or in production. The
earlier `process.env` approach worked under `output: "standalone"` (one process)
but not under `next dev`, where the hook runs in a different worker from the
request handlers — which is why dev used to need the values duplicated as env.

## Environment Variables

```bash
# Service key used to load OIDC and agent config from the JAS API
JAS_SERVICE_API_KEY="..."

# NextAuth secret (REQUIRED - generate with: npx auth secret)
AUTH_SECRET="your-generated-secret-key"

# Local dev only: pin the origin so the PKCE/state cookie is written and read
# on the same host
AUTH_URL="http://localhost:3000"
AUTH_TRUST_HOST="true"
```

### Generating AUTH_SECRET

```bash
npx auth secret
```

This writes `AUTH_SECRET` into `.env.local`.

## Authentik Application Settings

The dev application is `just-advance-hosting-services-dev`. Required redirect URIs:

- **Sign-in redirect URI**: `http://localhost:3000/api/auth/callback/authentik`
  (development)
- **Sign-out redirect URI**: `http://localhost:3000` (development)

For production, replace `localhost:3000` with the production domain.

The provider must be configured as a confidential (client secret) OAuth2/OIDC
provider with the authorization-code grant, and must expose the `groups` scope —
`lib/providers/authentik.ts` requests it and RBAC depends on the claim.
`offline_access` is requested so that refresh tokens are issued.

## Installation

```bash
pnpm install
```

## Usage

### Accessing Session in Server Components

```typescript
import { auth } from "@/auth";

export default async function Page() {
  const session = await auth();

  if (!session) {
    return <div>Please sign in</div>;
  }

  return <div>Welcome {session.user?.name}</div>;
}
```

### Accessing Session in Client Components

```typescript
"use client";

import { useSession } from "next-auth/react";

export function ClientComponent() {
  const { data: session, status } = useSession();

  if (status === "loading") return <div>Loading...</div>;
  if (!session) return <div>Not signed in</div>;

  return <div>Welcome {session.user?.name}</div>;
}
```

### Programmatic Sign In/Out

```typescript
"use client";

import { signIn, signOut } from "next-auth/react";

// Sign in
await signIn("authentik", { callbackUrl: "/dashboard" });

// Sign out
await signOut({ callbackUrl: "/" });
```

Prefer discovering the provider id (`getProviders()`) over hardcoding it, as
`app/(public)/cli/auth/_components/auto-sign-in.tsx` does — that page stays
correct if the provider is ever swapped again.

### Protecting Routes

There is **no `middleware.ts`**. Protection comes from the route-group layout at
`app/(authenticated)/layout.tsx`, which awaits `auth()` on the server and bails
out before rendering any child:

```typescript
const session = await auth();

// No session, or the refresh failed — send them to sign-in
if (!session || session.error === "RefreshAccessTokenError") {
  return <AuthRedirect />;
}

return <AuthSessionProvider session={session}>{children}</AuthSessionProvider>;
```

Consequences of that design:

- **To protect a new page, put it under `app/(authenticated)/`.** It inherits the
  guard with no per-page code.
- **Public pages live under `app/(public)/`** — the landing page,
  `/auth/signin`, and the CLI auth page. They are outside the guarded group, so
  nothing to opt out of.
- A **failed token refresh is treated as no session**, so an expired refresh
  token sends the user back to sign-in rather than leaving them on a page with a
  dead access token.
- The guard also supplies the session to client components via
  `AuthSessionProvider`, so `useSession()` works without a second fetch.

## Session Data

The session includes the following data:

- `user.name` — user's display name from the Authentik `profile` claim
- `user.email` — user's email
- `user.image` — profile image (`picture` claim, if available)
- `user.groups` — Authentik groups the user belongs to (`groups` scope)
- `accessToken` — OAuth access token (sent to the JAS API)
- `idToken` — ID token
- `error` — set to `"RefreshAccessTokenError"` when token refresh fails

### Using the Access Token

```typescript
const session = await auth();
const accessToken = session?.accessToken;

if (accessToken) {
  const response = await fetch("https://api.example.com/data", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}
```

## CLI Authentication Flow

The JAS CLI authenticates via a browser-based OAuth flow:

1. CLI opens `{frontend}/cli/auth?port={port}` in the user's browser
2. The page forces a fresh sign-in to guarantee newly issued tokens. It resolves
   the provider at runtime via `getProviders()` and calls `signIn(first.id, …)`
   from a client component — `signIn()` in a Server Component throws in
   Next.js 16+
3. If the user has an active SSO session, the redirect is automatic (no
   interaction needed)
4. After authentication the page receives fresh tokens and POSTs them to the
   CLI's local callback server at `http://localhost:{port}/callback`
5. The CLI stores the tokens in `~/.config/jas/tokens.json`

Authentik issues refresh tokens (the provider requests `offline_access`), and
`refreshAccessToken` in `auth.ts` uses them for the web session. The CLI page
still forces a full flow rather than refreshing, so the CLI always leaves with a
freshly minted token pair.

## TypeScript Types

```typescript
declare module "next-auth" {
  interface Session {
    accessToken?: string;
    idToken?: string;
    error?: string;
  }

  interface User {
    groups?: string[];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    idToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    groups?: string[];
  }
}
```

## Troubleshooting

### Common Issues

1. **"AUTH_SECRET is missing"**
   - Generate a secret using `npx auth secret`
   - Ensure `.env.local` exists and contains `AUTH_SECRET`

2. **"Incomplete OIDC config from JAS API"**
   - The API answered but one of `oidc_client_id` / `oidc_client_secret` /
     `oidc_issuer` was empty, meaning the API could not read
     `/apps/authentik/just-advance-hosting-services` in its `SECRET_ENV`. Check the
     API's Infisical identity scope, not the frontend's env
   - See what the frontend actually receives:
     `curl -s -H "Authorization: Bearer $JAS_SERVICE_API_KEY" -H 'X-Client-Type: frontend' $NEXT_PUBLIC_API_URL/api/v1/agent/config | jq '{oidc_client_id, oidc_issuer}'`

3. **Startup throws before serving anything**
   - `JAS_SERVICE_API_KEY` is unset, or the JAS API is unreachable —
     `warmAgentConfig()` retries 10 times and then raises

4. **"Invalid redirect URI"**
   - The Authentik application must list
     `http://localhost:3000/api/auth/callback/authentik`
   - Check the `authentik_issuer` secret includes the trailing
     `/application/o/<slug>/` path — the token endpoint is derived from it by
     stripping that suffix (`lib/token-refresh.ts`)

5. **PKCE / state check fails on the callback**
   - Set `AUTH_URL=http://localhost:3000` and `AUTH_TRUST_HOST=true` so the
     cookie and the callback share one origin

6. **"Session not persisting"**
   - Ensure cookies are enabled in the browser
   - Check that `AUTH_SECRET` is set correctly
   - Verify middleware is not blocking session cookies

7. **HTTP 431 after sign-in**
   - The Auth.js JWT cookie can exceed Node's 16 KB header limit. Both the
     production Dockerfile and `compose.yaml` set
     `NODE_OPTIONS=--max-http-header-size=65536` (JA-2718)

## Security Considerations

- **AUTH_SECRET**: must be kept secure and never committed to version control
- **The OIDC client secret**: server-side only, never exposed to the client. It is
  no longer an env var — it is held in memory after the config fetch
- **JAS_SERVICE_API_KEY**: a bearer credential for the JAS API — treat it as a
  secret, and never use a production key locally. Note that it is now what stands
  between a caller and the OIDC client secret: `/api/v1/agent/config` gates only on
  "is this a service identity" (`agent_config_handler.go:87`), so **any** valid
  service key can read that secret and the LLM API key. Pre-existing, tracked in
  §3b and item 6 of the API repo's
  `docs/security/dev-prod-credential-segregation.md`
- **HTTPS**: use HTTPS in production to protect authentication tokens
- **Session Expiration**: sessions expire after 30 days of inactivity
  (configurable in `auth.ts`)

## References

- [NextAuth.js Documentation](https://next-auth.js.org/)
- [Auth.js Authentik provider](https://authjs.dev/getting-started/providers/authentik)
- [Authentik OAuth2/OIDC provider docs](https://docs.goauthentik.io/docs/providers/oauth2/)
- [Next.js Authentication Guide](https://nextjs.org/docs/app/building-your-application/authentication)
