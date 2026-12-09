import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ConnectionForm from "../ConnectionForm";

const relayAnswer = (available) =>
  vi.fn(async () =>
    available
      ? new Response(JSON.stringify({ relay: "chatai" }), { headers: { "content-type": "application/json" } })
      : new Response("not found", { status: 404 }),
  );

describe("ConnectionForm", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("starts on the OpenAI-compatible form with the GWDG API prefilled", async () => {
    vi.stubGlobal("fetch", relayAnswer(true));
    render(<ConnectionForm />);
    expect(screen.getByDisplayValue("https://chat-ai.academiccloud.de/v1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save and connect" })).toBeEnabled();
  });

  it("asks for the session cookie in Chat AI mode and blocks saving without a relay", async () => {
    vi.stubGlobal("fetch", relayAnswer(false));
    render(<ConnectionForm />);
    fireEvent.click(screen.getByRole("button", { name: "GWDG Chat AI (browser session)" }));
    fireEvent.change(screen.getByPlaceholderText("mod_auth_openidc_session"), {
      target: { value: "abc" },
    });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/no Chat AI relay/));
    expect(screen.getByRole("button", { name: "Save and connect" })).toBeDisabled();
  });

  it("accepts a pasted name=value cookie when the relay exists", async () => {
    vi.stubGlobal("fetch", relayAnswer(true));
    render(<ConnectionForm />);
    fireEvent.click(screen.getByRole("button", { name: "GWDG Chat AI (browser session)" }));
    fireEvent.change(screen.getByPlaceholderText("mod_auth_openidc_session"), {
      target: { value: "mod_auth_openidc_session=abc" },
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Save and connect" })).toBeEnabled(),
    );
  });
});
