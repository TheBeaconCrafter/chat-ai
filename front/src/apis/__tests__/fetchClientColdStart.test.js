import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFetchClient } from "../fetchClient";
import { getColdStartSnapshot, resetColdStart } from "../../utils/coldStart";

const COLD_BODY = JSON.stringify({ error: "Model Not Loaded. Please try again in a few minutes." });
const cold = () => new Response(COLD_BODY, { status: 503 });
const json = (data) =>
  new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });

describe("fetchClient cold start", () => {
  let fetchMock;
  const client = () =>
    createFetchClient({ baseURL: "http://backend.test/", timeout: 1000, fetchImpl: fetchMock });

  beforeEach(() => {
    vi.useFakeTimers();
    resetColdStart();
    fetchMock = vi.fn();
  });
  afterEach(() => vi.useRealTimers());

  it("waits for a cold-starting model instead of two quick retries", async () => {
    fetchMock
      .mockResolvedValueOnce(cold())
      .mockResolvedValueOnce(cold())
      .mockResolvedValueOnce(cold())
      .mockResolvedValueOnce(json({ ok: true }));
    const pending = client().chat.completions.create(
      { model: "m-id", messages: [] },
      { modelLabel: "Model M" }
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(getColdStartSnapshot()).toMatchObject({ model: "Model M", attempt: 1 });
    await vi.advanceTimersByTimeAsync(10_000 + 12_000 + 15_000);
    expect(await pending).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(getColdStartSnapshot()).toBeNull();
  });

  it("throws a cold-start error after the wait", async () => {
    fetchMock.mockImplementation(async () => cold());
    const pending = client().chat.completions.create({ model: "m", messages: [] });
    const assertion = expect(pending).rejects.toMatchObject({ status: 503, coldStart: true });
    await vi.advanceTimersByTimeAsync(150_000);
    await assertion;
    expect(getColdStartSnapshot()).toBeNull();
  });

  it("is aborted by the stop button's signal", async () => {
    fetchMock.mockImplementation(async () => cold());
    const controller = new AbortController();
    const pending = client().chat.completions.create(
      { model: "m", messages: [] },
      { signal: controller.signal }
    );
    const assertion = expect(pending).rejects.toThrow("Request was aborted.");
    await vi.advanceTimersByTimeAsync(2000);
    controller.abort();
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getColdStartSnapshot()).toBeNull();
  });

  it("keeps the quick retries for an ordinary 503", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(json({ ok: 1 }));
    const pending = client().chat.completions.create({ model: "m", messages: [] });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await pending).toEqual({ ok: 1 });
    expect(getColdStartSnapshot()).toBeNull();
  });
});
