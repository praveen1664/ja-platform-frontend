import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface User {
    groups?: string[];
  }

  interface Session {
    accessToken?: string;
    idToken?: string;
    error?: string; // Error during token refresh
    user: {
      id?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      groups?: string[];
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    idToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    error?: string; // Error during token refresh
    groups?: string[];
  }
}
