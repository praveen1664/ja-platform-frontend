import Link from "next/link";
import { fetchSecretsProjects } from "./actions";
import { AuthenticationError } from "@/lib/services/factory";

export default async function SecretsProjectsPage() {
  let projects: Awaited<ReturnType<typeof fetchSecretsProjects>>["projects"] = [];
  try {
    const res = await fetchSecretsProjects();
    projects = res.projects;
  } catch (err) {
    if (err instanceof AuthenticationError) throw err;
    projects = [];
  }

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="mb-4 text-2xl font-semibold">Secrets</h1>
      {projects.length === 0 ? (
        <p className="text-gray-500">You don&apos;t have secret access to any projects.</p>
      ) : (
        <ul className="divide-y divide-gray-200 rounded-md border border-gray-200">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/secrets/${encodeURIComponent(p.slug)}`}
                className="block px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                {p.name}
                <span className="ml-2 text-xs text-gray-400">{p.slug}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
