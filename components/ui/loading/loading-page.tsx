import { Loader2 } from "lucide-react";

interface LoadingPageProps {
  title: string;
  subtitle: string;
  loadingMessage: string;
  loadingSubtext: string;
}

export function LoadingPage({
  title,
  subtitle,
  loadingMessage,
  loadingSubtext,
}: LoadingPageProps) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
            <p className="mt-2 text-gray-600">{subtitle}</p>
          </div>
        </div>
      </div>

      {/* Loading State */}
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="h-12 w-12 animate-spin text-cyan-600" />
        <p className="mt-4 text-lg font-medium text-gray-700">
          {loadingMessage}
        </p>
        <p className="mt-2 text-sm text-gray-500">{loadingSubtext}</p>
      </div>
    </main>
  );
}
