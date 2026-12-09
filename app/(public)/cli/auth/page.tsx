import { auth } from "@/auth";
import { CliAuthCallback } from "./_components/cli-auth-callback";
import { AutoSignIn } from "./_components/auto-sign-in";

export default async function CliAuthPage({
  searchParams,
}: {
  searchParams: Promise<{ port?: string; fresh?: string }>;
}) {
  const { port: portStr, fresh } = await searchParams;
  const port = parseInt(portStr ?? "", 10);

  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-red-500">Invalid or missing port parameter.</p>
      </div>
    );
  }

  // Force a fresh OIDC authentication to guarantee new tokens.
  // Uses a client component with signIn from next-auth/react to avoid
  // "Cookies can only be modified in a Server Action or Route Handler"
  // errors that occur when calling signIn() in Server Components (Next.js 16+).
  if (fresh !== "1") {
    return <AutoSignIn port={port} />;
  }

  let session;
  try {
    session = await auth();
  } catch {
    // auth() may throw when trying to update session cookies after a
    // failed token refresh — not allowed in Server Components.
    return <AutoSignIn port={port} />;
  }

  if (!session?.accessToken || !session?.idToken || session.error) {
    return <AutoSignIn port={port} />;
  }

  return (
    <CliAuthCallback
      accessToken={session.accessToken}
      idToken={session.idToken}
      port={port}
    />
  );
}
