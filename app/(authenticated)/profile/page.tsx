import { auth } from "@/auth";
import { ProfileContent } from "./_components";

export default async function ProfilePage() {
  const session = await auth();

  // Extract user info from session (guaranteed by authenticated layout)
  const name = session?.user?.name || null;
  const email = session?.user?.email || null;
  const groups = session?.user?.groups || [];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Profile</h1>
        <p className="mt-2 text-sm text-gray-600">
          View your user information and group memberships
        </p>
      </div>
      <ProfileContent name={name} email={email} groups={groups} />
    </main>
  );
}
