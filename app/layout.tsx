import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { auth } from "@/auth";
import { Navbar } from "@/components/layout/navbar";
import { AdminModeBanner, AdminModeReconciler } from "@/components/layout/admin-mode";
import { getMeService } from "@/lib/services";
import { isAdminModeActive } from "@/lib/admin-mode";
import type { AdminTier } from "@/lib/types/me.types";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Just Advance Hosting Services",
  description: "Just Advance Hosting Services - Kubernetes Project Management",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  let adminTier: AdminTier = "none";
  let adminMode = false;
  let staleCookie = false;
  if (session) {
    const cookieSet = await isAdminModeActive();
    try {
      adminTier = (await (await getMeService()).getIdentity()).adminTier;
    } catch {
      adminTier = "none";
    }
    if (cookieSet && adminTier === "none") {
      staleCookie = true; // demoted admin: clear on next render
    } else {
      adminMode = cookieSet;
    }
  }

  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {staleCookie && <AdminModeReconciler />}
        {adminMode && <AdminModeBanner />}
        <Navbar session={session} adminTier={adminTier} adminMode={adminMode} />
        {children}
      </body>
    </html>
  );
}
