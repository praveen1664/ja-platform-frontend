import { Loader2 } from "lucide-react";

export default function InfraProjectLoading() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="h-12 w-12 animate-spin text-cyan-600" />
      <p className="mt-4 text-lg font-medium text-gray-700">
        Loading UI Editor...
      </p>
      <p className="mt-2 text-sm text-gray-500">
        Please wait while we fetch the project configuration
      </p>
    </div>
  );
}
