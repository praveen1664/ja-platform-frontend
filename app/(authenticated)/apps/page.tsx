import { getAppService } from "@/lib/services";
import { AppList } from "./_components/app-list";
import { Plus } from "lucide-react";
import { Alert } from "@/components/ui";
import Link from "next/link";

export default async function AppsPage() {
  const appService = await getAppService();

  let apps: Awaited<ReturnType<typeof appService.listApps>>["data"]["apps"] =
    [];
  let error: string | undefined;

  try {
    const response = await appService.listApps();
    apps = response.data.apps;
  } catch (err) {
    console.error("Error fetching apps:", err);
    error =
      err instanceof Error ? err.message : "Failed to load apps";
  }

  const sortedApps = [...apps].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Apps</h1>
            <p className="mt-2 text-gray-600">
              Browse and manage deployed applications
            </p>
          </div>
          <Link
            href="/apps/new"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create App
          </Link>
        </div>
      </div>

      {error && (
        <Alert
          type="error"
          title="Error loading apps"
          message={error}
          className="mb-6"
        />
      )}

      <AppList apps={sortedApps} />
    </main>
  );
}
