import { beforeAll, describe, expect, it } from "vitest";
import i18n from "i18next";
import { isModelOffline, isOfflineStatus } from "../modelStatus";
import { friendlyModelError } from "../modelErrors";

describe("model status", () => {
  it("treats the documented `unavailable` like `offline`", () => {
    expect(isOfflineStatus("offline")).toBe(true);
    expect(isOfflineStatus("unavailable")).toBe(true);
    expect(isOfflineStatus("Unavailable ")).toBe(true);
    expect(isOfflineStatus("ready")).toBe(false);
    expect(isModelOffline({ status: "unavailable" })).toBe(true);
    expect(isModelOffline(undefined)).toBe(false);
  });
});

describe("friendlyModelError", () => {
  const t = (key, options) => i18n.getFixedT("en")(key, options);
  beforeAll(() => i18n.changeLanguage("en"));

  it("explains a model that did not finish starting", () => {
    const error = Object.assign(new Error("503 Model Not Loaded. Please try again in a few minutes."), {
      status: 503,
    });
    expect(friendlyModelError(error, { t, model: "Qwen" })).toBe(
      "Qwen did not finish starting on the cluster. Please try again in a few minutes."
    );
  });

  it("explains a 429", () => {
    expect(friendlyModelError({ status: 429, headers: { "x-ratelimit-scope": "user" } }, { t })).toBe(
      "Your request limit is reached."
    );
  });

  it("leaves other errors to the caller", () => {
    expect(friendlyModelError(new Error("500 boom"), { t })).toBeNull();
  });
});
