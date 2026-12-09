import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({
  auth: mockAuth,
}));

vi.mock("../_components/cli-auth-callback", () => ({
  CliAuthCallback: (props: {
    accessToken: string;
    idToken: string;
    port: number;
  }) => ({
    type: "CliAuthCallback",
    props,
  }),
}));

const { AutoSignIn: MockAutoSignIn } = vi.hoisted(() => {
  const AutoSignIn = (props: { port: number }) => ({
    type: "AutoSignIn",
    props,
  });
  return { AutoSignIn };
});

vi.mock("../_components/auto-sign-in", () => ({
  AutoSignIn: MockAutoSignIn,
}));

import CliAuthPage from "../page";

describe("CliAuthPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("port validation", () => {
    it("shows error when port is missing", async () => {
      const result = await CliAuthPage({
        searchParams: Promise.resolve({}),
      });

      expect(result).toBeTruthy();
      const div = result as React.JSX.Element;
      expect(div.props.children.props.children).toBe(
        "Invalid or missing port parameter."
      );
      expect(mockAuth).not.toHaveBeenCalled();
    });

    it("shows error when port is not a number", async () => {
      const result = await CliAuthPage({
        searchParams: Promise.resolve({ port: "abc" }),
      });

      const div = result as React.JSX.Element;
      expect(div.props.children.props.children).toBe(
        "Invalid or missing port parameter."
      );
    });

    it("shows error when port is below 1024", async () => {
      const result = await CliAuthPage({
        searchParams: Promise.resolve({ port: "80" }),
      });

      const div = result as React.JSX.Element;
      expect(div.props.children.props.children).toBe(
        "Invalid or missing port parameter."
      );
    });

    it("shows error when port is above 65535", async () => {
      const result = await CliAuthPage({
        searchParams: Promise.resolve({ port: "70000" }),
      });

      const div = result as React.JSX.Element;
      expect(div.props.children.props.children).toBe(
        "Invalid or missing port parameter."
      );
    });
  });

  describe("fresh token enforcement", () => {
    it("renders AutoSignIn when fresh param is absent", async () => {
      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "8457" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBe(MockAutoSignIn);
      expect(result.props.port).toBe(8457);
      expect(mockAuth).not.toHaveBeenCalled();
    });

    it("renders AutoSignIn when fresh param is not '1'", async () => {
      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "8457", fresh: "0" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBe(MockAutoSignIn);
      expect(result.props.port).toBe(8457);
      expect(mockAuth).not.toHaveBeenCalled();
    });

    it("does not render AutoSignIn when fresh=1, calls auth instead", async () => {
      mockAuth.mockResolvedValue({
        accessToken: "access-123",
        idToken: "id-123",
      });

      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "8457", fresh: "1" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).not.toBe(MockAutoSignIn);
      expect(mockAuth).toHaveBeenCalled();
    });
  });

  describe("session handling with fresh=1", () => {
    it("renders AutoSignIn when session has no accessToken", async () => {
      mockAuth.mockResolvedValue({ idToken: "id-123" });

      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "9000", fresh: "1" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBe(MockAutoSignIn);
      expect(result.props.port).toBe(9000);
    });

    it("renders AutoSignIn when session has no idToken", async () => {
      mockAuth.mockResolvedValue({ accessToken: "access-123" });

      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "9000", fresh: "1" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBe(MockAutoSignIn);
      expect(result.props.port).toBe(9000);
    });

    it("renders AutoSignIn when session has error", async () => {
      mockAuth.mockResolvedValue({
        accessToken: "access-123",
        idToken: "id-123",
        error: "RefreshAccessTokenError",
      });

      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "9000", fresh: "1" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBe(MockAutoSignIn);
      expect(result.props.port).toBe(9000);
    });

    it("renders AutoSignIn when session is null", async () => {
      mockAuth.mockResolvedValue(null);

      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "9000", fresh: "1" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBe(MockAutoSignIn);
      expect(result.props.port).toBe(9000);
    });

    it("renders AutoSignIn when auth() throws", async () => {
      mockAuth.mockRejectedValue(
        new Error("Cookies can only be modified in a Server Action")
      );

      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "9000", fresh: "1" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBe(MockAutoSignIn);
      expect(result.props.port).toBe(9000);
    });

    it("renders CliAuthCallback with fresh tokens on valid session", async () => {
      mockAuth.mockResolvedValue({
        accessToken: "fresh-access-token",
        idToken: "fresh-id-token",
      });

      const result = (await CliAuthPage({
        searchParams: Promise.resolve({ port: "8457", fresh: "1" }),
      })) as { type: string; props: Record<string, unknown> };

      expect(result.type).toBeTypeOf("function");
      expect(result.props.accessToken).toBe("fresh-access-token");
      expect(result.props.idToken).toBe("fresh-id-token");
      expect(result.props.port).toBe(8457);
    });
  });

  describe("port edge cases", () => {
    it("accepts port 1024 (minimum valid)", async () => {
      mockAuth.mockResolvedValue({
        accessToken: "a",
        idToken: "b",
      });

      const result = await CliAuthPage({
        searchParams: Promise.resolve({ port: "1024", fresh: "1" }),
      });

      expect(result).toBeTruthy();
      expect(mockAuth).toHaveBeenCalled();
    });

    it("accepts port 65535 (maximum valid)", async () => {
      mockAuth.mockResolvedValue({
        accessToken: "a",
        idToken: "b",
      });

      const result = await CliAuthPage({
        searchParams: Promise.resolve({ port: "65535", fresh: "1" }),
      });

      expect(result).toBeTruthy();
      expect(mockAuth).toHaveBeenCalled();
    });
  });
});
