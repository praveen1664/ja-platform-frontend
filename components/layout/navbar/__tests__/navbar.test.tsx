// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { Navbar } from "../navbar";
import type { Session } from "next-auth";

const session = { user: { name: "Advancetechie", email: "m@n.io" }, expires: "" } as Session;

afterEach(() => cleanup());

describe("Navbar admin mode", () => {
  it("renders the toggle when adminTier is not none", () => {
    render(<Navbar session={session} adminTier="full" adminMode={false} />);
    expect(screen.getByRole("button", { name: /enable admin mode/i })).toBeInTheDocument();
  });

  it("does not render the toggle when adminTier is none", () => {
    render(<Navbar session={session} adminTier="none" adminMode={false} />);
    expect(screen.queryByRole("button", { name: /enable admin mode/i })).not.toBeInTheDocument();
  });

  it("hides the Secrets link for a read-tier admin in admin mode", () => {
    render(<Navbar session={session} adminTier="read" adminMode={true} />);
    expect(screen.queryByRole("link", { name: /^secrets$/i })).not.toBeInTheDocument();
  });

  it("shows the Secrets link for a full-tier admin in admin mode", () => {
    render(<Navbar session={session} adminTier="full" adminMode={true} />);
    expect(screen.getByRole("link", { name: /^secrets$/i })).toBeInTheDocument();
  });
});
