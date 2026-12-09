import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../Others/E2eeLock", () => ({ default: () => null }));

import ModelPicker from "../ModelPicker";
import { modelFamily } from "../ProviderMark";

const models = [
  { id: "qwen3-30b", name: "Qwen 3 30B A3B Instruct", status: "ready" },
  { id: "gemma-3-27b", name: "Gemma 3 27B", company: "Google", status: "ready" },
  { id: "gpt-x", name: "External GPT", external: true, status: "ready" },
];

const options = () => screen.getAllByRole("option").map((o) => o.textContent);

describe("ModelPicker", () => {
  it("lists every model and marks the selected one", () => {
    render(<ModelPicker modelsData={models} selectedModel={models[1]} />);

    expect(options()).toHaveLength(3);
    expect(screen.getByRole("option", { name: /Gemma 3 27B/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("option", { name: /Qwen/ })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  it("shows the external-data warning only on external models", () => {
    render(<ModelPicker modelsData={models} />);

    const external = screen.getByRole("option", { name: /External GPT/ });
    expect(external.querySelector(".text-warning")).not.toBeNull();
    const local = screen.getByRole("option", { name: /Gemma/ });
    expect(local.querySelector(".text-warning")).toBeNull();
  });

  it("filters by name, id or company and picks the first match on Enter", () => {
    const onChange = vi.fn();
    const onSelected = vi.fn();
    render(
      <ModelPicker modelsData={models} onChange={onChange} onSelected={onSelected} />,
    );
    const input = screen.getByRole("textbox");

    fireEvent.change(input, { target: { value: "google" } });
    expect(options()).toHaveLength(1);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(models[1]);
    expect(onSelected).toHaveBeenCalled();
  });

  it("reports a click and says so when nothing matches", () => {
    const onChange = vi.fn();
    render(<ModelPicker modelsData={models} onChange={onChange} />);

    fireEvent.click(screen.getByRole("option", { name: /Qwen/ }));
    expect(onChange).toHaveBeenCalledWith(models[0]);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "zzz" } });
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });
});

describe("ModelPicker capabilities", () => {
  it("shows the input and thinking capabilities of each model", () => {
    const list = [
      { id: "vision-x", name: "Vision X", input: ["text", "image", "video"], output: ["text", "thought"] },
      { id: "plain-x", name: "Plain X", input: ["text"], output: ["text"] },
    ];
    render(<ModelPicker modelsData={list} selectedModel={list[0]} />);

    const vision = screen.getByRole("option", { name: /Vision X/ });
    const labels = [...vision.querySelectorAll("[data-guide='model-capabilities'] title")].map(
      (node) => node.textContent,
    );
    expect(labels).toEqual([
      "Image input",
      "Video input",
      "Thinking",
    ]);
    const plain = screen.getByRole("option", { name: /Plain X/ });
    expect(plain.querySelector("[data-guide='model-capabilities']")).toBeNull();
  });
});

describe("modelFamily", () => {
  it("detects the family from company, name or id", () => {
    expect(modelFamily(models[0])).toBe("qwen");
    expect(modelFamily(models[1])).toBe("google");
    expect(modelFamily({ id: "meta-llama-3.1-8b" })).toBe("meta");
    expect(modelFamily({ name: "Mistral Large" })).toBe("mistral");
    expect(modelFamily({ id: "deepseek-v4-flash-0731" })).toBe("deepseek");
    expect(modelFamily({ name: "EuroLLM 22B Instruct 2512" })).toBe("eurollm");
    expect(modelFamily({ id: "glm-5.3-flash", name: "GLM 5.3 Flash" })).toBe("glm");
    expect(modelFamily({ name: "OpenAI GPT-4.1 Mini (External)" })).toBe("openai");
    expect(modelFamily({ id: "openai-gpt-5-nano" })).toBe("openai");
    expect(modelFamily({ id: "o3-mini" })).toBe("openai");
    expect(modelFamily({ name: "Anthropic Claude Sonnet 4.6 (External)" })).toBe("anthropic");
    expect(modelFamily({ id: "claude-sonnet-5" })).toBe("anthropic");
    expect(modelFamily({ name: "Qwen 3 Omni 30B" })).toBe("qwen");
    expect(modelFamily({ name: "Something else" })).toBeNull();
  });
});
