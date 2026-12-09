"use client";

import { useEffect } from "react";
import { signIn } from "next-auth/react";
import { AlertTriangle, LogIn, RefreshCw } from "lucide-react";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Check if the error is an authentication error
 */
function isAuthError(error: Error): boolean {
  return (
    error.name === "AuthenticationError" ||
    error.message.includes("Authentication required") ||
    error.message.includes("No valid session")
  );
}

export default function AuthenticatedError({ error, reset }: ErrorProps) {
  const authError = isAuthError(error);

  useEffect(() => {
    console.error("Authenticated route error:", error);
  }, [error]);

  const handleSignIn = () => {
    signIn();
  };

  if (authError) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center mb-6">
            <AlertTriangle className="h-8 w-8 text-amber-600" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Session Expired
          </h1>

          <p className="text-gray-600 mb-6">
            Your session has expired or is no longer valid. Please sign in again
            to continue.
          </p>

          <button
            onClick={handleSignIn}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <LogIn className="h-4 w-4" />
            Sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto h-16 w-16 rounded-full bg-red-100 flex items-center justify-center mb-6">
          <AlertTriangle className="h-8 w-8 text-red-600" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Something went wrong
        </h1>

        <p className="text-gray-600 mb-6">
          An error occurred while loading this page. Please try again or contact
          support if the problem persists.
        </p>

        {error.digest && (
          <p className="text-xs text-gray-400 mb-6 font-mono">
            Error ID: {error.digest}
          </p>
        )}

        <div className="flex justify-center gap-3">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
