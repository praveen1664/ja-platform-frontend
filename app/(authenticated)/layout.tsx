import { auth } from "@/auth";
import { AuthSessionProvider } from "@/components/auth";
import { AuthRedirect } from "./_components/auth-redirect";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  // If no session or token refresh failed, redirect to sign-in
  if (!session || session.error === "RefreshAccessTokenError") {
    return <AuthRedirect />;
  }

  // Session exists, render children with session context
  return <AuthSessionProvider session={session}>{children}</AuthSessionProvider>;
}
