import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COLD_START_MAX_WAIT_MS,
  coldStartDelay,
  coldStartFetch,
  getColdStartSnapshot,
  isColdStartError,
  isColdStartResponse,
  resetColdStart,
} from "../coldStart";

const COLD_BODY = "Model Not Loaded. Please try again in a few minutes.";
const cold = () => new Response(JSON.stringify({ error: COLD_BODY }), { status: 503 });
const ok = () => new Response("ok", { status: 200 });

describe("cold-start detection", () => {
  it("recognises the scheduler's 503 only", () => {
    expect(isColdStartResponse(503, COLD_BODY)).toBe(true);
    expect(isColdStartResponse(503, "Service Unavailable")).toBe(false);
    expect(isColdStartResponse(500, COLD_BODY)).toBe(false);
  });

  it("recognises errors of either client", () => {
    expect(isColdStartError({ status: 503, message: `503 ${COLD_BODY}` })).toBe(true);
    expect(isColdStartError(new Error(`503 ${COLD_BODY}`))).toBe(true);
    expect(isColdStartError({ coldStart: true })).toBe(true);
    expect(isColdStartError(new Error("503 Service Unavailable"))).toBe(false);
  });

  it("waits 10–15 s between attempts", () => {
    expect(coldStartDelay(0)).toBe(10_000);
    expect(coldStartDelay(5)).toBe(15_000);
  });
});

describe("coldStartFetch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetColdStart();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("retries until the model answers and reports the wait meanwhile", async () => {
    const base = vi.fn().mockResolvedValueOnce(cold()).mockResolvedValueOnce(cold()).mockResolvedValueOnce(ok());
    const pending = coldStartFetch(base, { model: "Llama" })("/chat/completions", {});
    await vi.advanceTimersByTimeAsync(0);
    expect(getColdStartSnapshot()).toMatchObject({ model: "Llama", attempt: 1 });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(getColdStartSnapshot()).toMatchObject({ attempt: 2 });
    await vi.advanceTimersByTimeAsync(12_000);
    const response = await pending;
    expect(response.status).toBe(200);
    expect(base).toHaveBeenCalledTimes(3);
    expect(getColdStartSnapshot()).toBeNull();
  });

  it("gives up after about two minutes and returns the last 503", async () => {
    const base = vi.fn().mockImplementation(async () => cold());
    const pending = coldStartFetch(base)("/x", {});
    await vi.advanceTimersByTimeAsync(COLD_START_MAX_WAIT_MS + 30_000);
    const response = await pending;
    expect(response.status).toBe(503);
    expect(await response.text()).toContain("Model Not Loaded");
    expect(base.mock.calls.length).toBeGreaterThan(5);
    expect(getColdStartSnapshot()).toBeNull();
  });

  it("stops waiting when the request is aborted", async () => {
    const controller = new AbortController();
    const base = vi.fn().mockImplementation(async () => cold());
    const pending = coldStartFetch(base)("/x", { signal: controller.signal });
    const assertion = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(1000);
    controller.abort();
    await assertion;
    expect(base).toHaveBeenCalledTimes(1);
    expect(getColdStartSnapshot()).toBeNull();
  });

  it("passes every other answer straight through", async () => {
    const other = new Response("busy", { status: 503 });
    const base = vi.fn().mockResolvedValue(other);
    expect(await coldStartFetch(base)("/x", {})).toBe(other);
    expect(base).toHaveBeenCalledTimes(1);
  });
});
