import { describe, expect, it } from "vitest";

import { shortModelName } from "../modelNames";

describe("shortModelName", () => {
  it("cuts the name after the parameter count", () => {
    expect(shortModelName({ name: "Qwen 3 30B A3B Instruct 2507" })).toBe("Qwen 3 30B");
    expect(shortModelName({ name: "Llama 3.1 8b Instruct" })).toBe("Llama 3.1 8b");
    expect(shortModelName({ name: "DeepSeek R1 1.5B Distill" })).toBe("DeepSeek R1 1.5B");
  });

  it("keeps the first three words when there is no count", () => {
    expect(shortModelName({ name: "Mistral Large Instruct 2411" })).toBe("Mistral Large Instruct");
    expect(shortModelName({ name: "GPT 4o" })).toBe("GPT 4o");
  });

  it("falls back to the id and to an empty label", () => {
    expect(shortModelName({ id: "meta-llama-3.1-8b-instruct" })).toBe("meta-llama-3.1-8b-instruct");
    expect(shortModelName(undefined)).toBe("");
  });
});
