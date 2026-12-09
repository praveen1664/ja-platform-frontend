"use client";

import { signIn, getProviders } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Lock, Key, Loader2, Info, AlertTriangle } from "lucide-react";

/**
 * Error messages for different authentication error types
 */
const errorMessages: Record<string, { title: string; description: string }> = {
  session_expired: {
    title: "Session Expired",
    description: "Your session has expired. Please sign in again to continue.",
  },
};

export default function SignInPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [providerId, setProviderId] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";
  const error = searchParams.get("error");
  const errorInfo = error ? errorMessages[error] : null;

  // Discover the configured provider from next-auth
  useEffect(() => {
    getProviders().then((providers) => {
      if (providers) {
        const first = Object.values(providers)[0];
        if (first) setProviderId(first.id);
      }
    });
  }, []);

  const handleSignIn = async () => {
    if (!providerId) return;
    setIsLoading(true);
    try {
      await signIn(providerId, { callbackUrl });
    } catch (error) {
      console.error("Sign in error:", error);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        {/* Card Container */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
          {/* Header Section with Accent */}
          <div className="bg-gradient-to-r from-gray-900 to-gray-800 px-8 py-10 text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center mb-4">
              <Lock className="h-10 w-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-white">
              Welcome Back
            </h2>
            <p className="mt-2 text-sm text-gray-300">
              Just Advance Hosting Services
            </p>
          </div>

          {/* Form Section */}
          <div className="px-8 py-8">
            <div className="space-y-6">
              {/* Session Expired Error Banner */}
              {errorInfo && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-amber-800">
                        {errorInfo.title}
                      </p>
                      <p className="text-sm text-amber-700 mt-1">
                        {errorInfo.description}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <p className="text-sm text-gray-600 text-center mb-6">
                  Sign in with your organization account to access Kubernetes projects and manage your applications.
                </p>
              </div>

              <button
                onClick={handleSignIn}
                disabled={isLoading}
                className="group relative flex w-full justify-center items-center gap-3 rounded-lg bg-gray-900 px-4 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 hover:shadow-md"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin h-5 w-5 text-white" />
                    <span>Redirecting...</span>
                  </>
                ) : (
                  <>
                    <Key className="h-5 w-5" />
                    <span>Sign in with SSO</span>
                  </>
                )}
              </button>

              {isLoading && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
                  <div className="flex items-start gap-3">
                    <Info className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-blue-800">
                      Please wait while we securely redirect you to the authentication page...
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="bg-gray-50 px-8 py-4 border-t border-gray-200">
            <p className="text-xs text-center text-gray-500">
              By signing in, you agree to our terms of service and privacy policy.
            </p>
          </div>
        </div>

        {/* Additional Info */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            Need help?{" "}
            <a
              href="#"
              className="font-medium text-gray-900 hover:text-gray-700 transition-colors"
            >
              Contact support
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
