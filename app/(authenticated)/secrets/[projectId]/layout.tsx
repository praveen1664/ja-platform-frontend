import Link from "next/link";

export default async function SecretsProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const decoded = decodeURIComponent(projectId);
  return (
    <div className="mx-auto max-w-6xl p-6">
      <nav className="mb-4 text-sm text-gray-500">
        <Link href="/secrets" className="hover:underline">Secrets</Link>
        <span className="mx-2">/</span>
        <span className="text-gray-800">{decoded}</span>
      </nav>
      {children}
    </div>
  );
}
