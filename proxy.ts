export { auth as proxy } from "@/auth";

/**
 * Server Components can't set cookies, so a token refresh triggered by
 * `await auth()` in a layout/page silently drops the rotated refresh token —
 * the browser keeps presenting the old one, which Authentik has already
 * consumed, and every subsequent refresh fails with invalid_grant. Running
 * `auth()` here instead means the refresh happens on the one path (the
 * proxy, formerly "middleware") where next-auth actually forwards
 * `Set-Cookie` back to the browser, before the request ever reaches a
 * Server Component. Runs on the Node.js runtime (Next 16's default for the
 * proxy convention, confirmed via .next/server/functions-config-manifest.json
 * — not Edge), so it's fine that this pulls in Node-runtime code.
 */
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
