"use client";

import Link from "next/link";
import { signIn, signOut } from "next-auth/react";
import { useState } from "react";
import { Session } from "next-auth";
import { Loader2 } from "lucide-react";
import { AdminModeToggle } from "@/components/layout/admin-mode";
import type { AdminTier } from "@/lib/types/me.types";

interface NavbarProps {
  session?: Session | null;
  adminTier?: AdminTier;
  adminMode?: boolean;
}

export function Navbar({ session, adminTier = "none", adminMode = false }: NavbarProps) {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signIn();
    } catch (error) {
      console.error("Sign in error:", error);
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      console.error("Sign out error:", error);
      setIsSigningOut(false);
    }
  };

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo/Brand */}
          <div className="flex items-center">
            <Link
              href="/"
              className="text-xl font-bold text-gray-900 hover:text-gray-700 transition-colors"
            >
              Just Advance Hosting Services
            </Link>
          </div>

          {/* Navigation Items */}
          <div className="flex items-center space-x-6">
            <Link
              href="/apps"
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
            >
              Apps
            </Link>
            <Link
              href="/projects"
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
            >
              Projects
            </Link>
            {!(adminMode && adminTier === "read") && (
              <Link
                href="/secrets"
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
              >
                Secrets
              </Link>
            )}
            <Link
              href="/chat"
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
            >
              Chat
            </Link>
            {/* Authentication */}
            <div className="flex items-center space-x-3">
              {session ? (
                <div className="flex items-center space-x-3">
                  <Link
                    href="/profile"
                    className="px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
                  >
                    {session.user?.name || session.user?.email || "Profile"}
                  </Link>
                  {adminTier !== "none" && <AdminModeToggle active={adminMode} />}
                  <button
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    className="px-4 py-2 text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {isSigningOut && <Loader2 className="animate-spin h-4 w-4" />}
                    {isSigningOut ? "Signing Out..." : "Sign Out"}
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleSignIn}
                  disabled={isSigningIn}
                  className="px-4 py-2 text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSigningIn && <Loader2 className="animate-spin h-4 w-4" />}
                  {isSigningIn ? "Signing In..." : "Sign In"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
