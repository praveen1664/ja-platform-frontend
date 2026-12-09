import { Loader2 } from "lucide-react";

export default function CodeEditorLoading() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="h-12 w-12 animate-spin text-cyan-600" />
      <p className="mt-4 text-lg font-medium text-gray-700">
        Loading code editor...
      </p>
      <p className="mt-2 text-sm text-gray-500">
        Please wait while we prepare the editor
      </p>
    </div>
  );
}
