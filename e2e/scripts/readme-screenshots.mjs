#!/usr/bin/env node
// Retakes the README's before/after screenshots (assets/readme/*.png).
//
//   node scripts/readme-screenshots.mjs --url http://localhost:8090 --prefix after
//   node scripts/readme-screenshots.mjs --url http://localhost:8092 --prefix before
//
// Start each app with `CONFIG_LOCATION=../e2e/fixtures/front.e2e.json npm run dev`
// (the upstream checkout on another port). Every upstream call is mocked here,
// so nothing has to listen on the backend port. It drives the installed Chrome.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, index, all) => {
    if (value.startsWith("--")) pairs.push([value.slice(2), all[index + 1]]);
    return pairs;
  }, []),
);
const BASE = args.url ?? "http://localhost:8090";
const PREFIX = args.prefix ?? "after";
const ONLY = args.only ? new Set(args.only.split(",")) : null;
const OUT =
  args.out ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../assets/readme");
mkdirSync(OUT, { recursive: true });

const MODELS = [
  ["deepseek-v4.1-flash-1017", "Qwen 3 30B A3B Instruct 2507", "Alibaba", false, ["text", "image"], 2],
  ["qwen3-235b-a22b", "Qwen 3 235B A22B Thinking", "Alibaba", false, ["text"], 3],
  ["llama-3.3-70b-instruct", "Llama 3.3 70B Instruct", "Meta", false, ["text"], 1],
  ["mistral-large-instruct", "Mistral Large Instruct", "Mistral", false, ["text"], 1],
  ["gemma-3-27b-it", "Gemma 3 27B Instruct", "Google", false, ["text", "image"], 2],
  ["openai-gpt-5", "GPT-5", "OpenAI", true, ["text", "image"], 0],
  ["openai-o3", "o3", "OpenAI", true, ["text", "image"], 0],
  ["claude-sonnet-4.5", "Claude Sonnet 4.5", "Anthropic", true, ["text", "image"], 0],
].map(([id, name, company, external, input, demand]) => ({
  id,
  object: "model",
  name,
  company,
  owned_by: company,
  external,
  input,
  output: ["text"],
  demand,
  status: "ready",
  created: 1767225600,
  releaseDate: "2026-01-01",
  contextLength: "128000",
  numParameters: "",
  modelFamily: company,
  description: `${name}, served ${external ? "by an external provider" : "on GWDG hardware"}.`,
}));

const GRADIENT = `**Gradient descent** finds the minimum of a function by repeatedly stepping against its gradient. Each step moves the parameters a little in the direction that lowers the loss the most; the step size is the *learning rate*.

If the learning rate is too large the steps overshoot and diverge; too small and training crawls. In practice we use mini-batches (stochastic gradient descent) and adaptive variants such as Adam.

\`\`\`python
import numpy as np


def descend(grad, x, lr=0.1, steps=50):
    for _ in range(steps):
        x = x - lr * grad(x)
    return x


# minimum of f(x) = (x - 3)^2
print(descend(lambda x: 2 * (x - 3), x=0.0))  # ~3.0
\`\`\`

| Variant | Uses | Typical lr |
| --- | --- | --- |
| Batch GD | whole dataset | 0.1 |
| SGD | one sample | 0.01 |
| Adam | mini-batches | 0.001 |
`;

const CHATS = [
  ["Pandas groupby question", "How do I count rows per group in pandas?", "Use `df.groupby(\"col\").size()` — or `.value_counts()` on a single column."],
  ["Email to the IT helpdesk", "Draft a short email asking the IT helpdesk to reset my VPN token.", "Subject: VPN token reset\n\nHello, could you please reset my VPN token? Thank you."],
  ["Literature review outline", "Outline a literature review on federated learning.", "1. Motivation\n2. Methods\n3. Privacy\n4. Open problems"],
  ["Regex for German postcodes", "Regex for German postcodes?", "`^\\d{5}$` matches the five-digit German postal codes."],
  ["Explain gradient descent", "Explain gradient descent in two short paragraphs and show a tiny Python example.", GRADIENT],
];

const sse = (delta, finish = null) =>
  `data: ${JSON.stringify({
    id: "chatcmpl-readme",
    object: "chat.completion.chunk",
    created: 1767225600,
    model: "readme",
    choices: [{ index: 0, delta, finish_reason: finish }],
  })}\n\n`;

const lastUser = (body) => {
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m?.role !== "user") continue;
    if (typeof m.content === "string") return m.content;
    if (Array.isArray(m.content))
      return m.content.map((p) => p?.text ?? "").join(" ");
  }
  return "";
};

async function mock(page) {
  const json = (route, body) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await page.route(/\/models(\?.*)?$/, (route) => json(route, { object: "list", data: MODELS }));
  await page.route(/\/user(\?.*)?$/, (route) =>
    json(route, {
      username: "sample-user",
      firstname: "Sample",
      lastname: "User",
      email: "sample.user@example.org",
      organization: "GWDG",
      external: { limits: { user: { monthly_usage: 4.2, monthly_limit: 100 }, org: { monthly_usage: 61, monthly_limit: 500 } } },
      limits: { user: { monthly_usage: 5.5, monthly_limit: 100 }, org: { monthly_usage: 79, monthly_limit: 1000 } },
      internal: { limits: { user: { monthly_usage: 1.3, monthly_limit: 100 }, org: { monthly_usage: 18, monthly_limit: 500 } } },
    }),
  );
  await page.route(/\/chat\/completions(\?.*)?$/, async (route) => {
    let body = {};
    try {
      body = route.request().postDataJSON() ?? {};
    } catch {}
    const prompt = lastUser(body);
    const chat = CHATS.find(([, p]) => prompt.includes(p));
    if (body.stream) {
      await route.fulfill({
        status: 200,
        headers: {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          "access-control-allow-origin": "*",
          "access-control-expose-headers": "*",
          "x-ratelimit-limit-requests-hour": "500",
          "x-ratelimit-remaining-requests-hour": "478",
          "x-ratelimit-reset-requests-hour": "1800",
          "x-ratelimit-limit-requests-day": "3000",
          "x-ratelimit-remaining-requests-day": "2911",
          "x-ratelimit-reset-requests-day": "36000",
        },
        body: [
          sse({ role: "assistant", content: "" }),
          sse({ content: chat ? chat[2] : "Okay." }),
          sse({}, "stop"),
          "data: [DONE]\n\n",
        ].join(""),
      });
      return;
    }
    const titled = CHATS.find(([, p]) => JSON.stringify(body).includes(p));
    await json(route, {
      id: "chatcmpl-readme",
      object: "chat.completion",
      created: 1767225600,
      model: "readme",
      choices: [{ index: 0, message: { role: "assistant", content: titled ? titled[0] : "Chat" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
  });
}

const settle = (page, ms = 700) => page.waitForTimeout(ms);

async function dismissDialogs(page) {
  for (const name of [/skip tour/i, /^skip$/i, /not now/i, /maybe later/i]) {
    const button = page.getByRole("button", { name }).first();
    if (await button.isVisible().catch(() => false)) {
      await button.click().catch(() => {});
      await settle(page, 300);
    }
  }
  await page.keyboard.press("Escape").catch(() => {});
}

async function composer(page) {
  const box = page.locator("textarea:visible").last();
  await box.waitFor({ state: "visible", timeout: 15000 });
  return box;
}

async function newChat(page) {
  await page.keyboard.press("Control+Shift+O").catch(() => {});
  await settle(page, 400);
  for (const name of [/^new chat$/i]) {
    const link = page.getByText(name).first();
    if (await link.isVisible().catch(() => false)) {
      await link.click().catch(() => {});
      break;
    }
  }
  await settle(page, 600);
}

async function seed(page) {
  for (const [, prompt] of CHATS) {
    await newChat(page);
    await dismissDialogs(page);
    const box = await composer(page);
    await box.click();
    await box.fill(prompt);
    await box.press("Enter");
    await page.getByText(prompt).first().waitFor({ timeout: 15000 });
    await settle(page, 1800);
  }
  await page.mouse.move(5, 5);
  // Leave the long answer at the top of the conversation.
  await page.evaluate(() =>
    document.querySelectorAll("*").forEach((el) => {
      if (el.scrollHeight > el.clientHeight + 40 && getComputedStyle(el).overflowY !== "visible")
        el.scrollTop = 0;
    }),
  );
  await settle(page);
}

async function shot(page, name) {
  if (ONLY && !ONLY.has(name)) return;
  await page.mouse.move(2, 2);
  await settle(page, 500);
  const file = path.join(OUT, `${PREFIX}-${name}.png`);
  await page.screenshot({ path: file });
  console.log("wrote", file);
}

async function clickFirst(page, locators) {
  for (const locator of locators) {
    const el = locator.first();
    if (await el.isVisible().catch(() => false)) {
      await el.click();
      return true;
    }
  }
  return false;
}

async function openModels(page) {
  // The composer's model button: the visible one lowest on the page.
  const buttons = page.locator('button:visible:has-text("Qwen 3")');
  const count = await buttons.count();
  let best = null;
  let bestY = -1;
  for (let i = 0; i < count; i += 1) {
    const box = await buttons.nth(i).boundingBox();
    if (box && box.y > bestY && box.y < (page.viewportSize()?.height ?? 800)) {
      best = buttons.nth(i);
      bestY = box.y;
    }
  }
  if (best) {
    await best.click({ force: true });
    return;
  }
  // Upstream's phone header shows only the company badge.
  await clickFirst(page, [page.locator('button:visible:has-text("Alibaba")')]);
}

// The fork's header toggle, else upstream's sidebar chevron / phone hamburger.
async function toggleSidebar(page) {
  if (await clickFirst(page, [page.getByRole("button", { name: /toggle sidebar|show or hide the sidebar/i })])) return;
  const width = page.viewportSize()?.width ?? 1280;
  if (width < 768) {
    await clickFirst(page, [page.locator("button:has(svg.text-accent)")]);
    return;
  }
  await page.evaluate(() => {
    const candidates = [...document.querySelectorAll("button")].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.top < 80 && r.left > 150 && r.left < 260;
    });
    candidates[0]?.click();
  });
}

async function setDark(page, want) {
  for (let i = 0; i < 3; i += 1) {
    const dark = await page.evaluate(() => document.body.classList.contains("dark"));
    if (dark === want) return;
    await clickFirst(page, [page.locator('[data-guide="theme-toggle"]')]);
    await settle(page, 700);
  }
}

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  await mock(page);
  await page.goto(BASE + "/");
  await settle(page, 2500);
  await dismissDialogs(page);
  await seed(page);
  await setDark(page, true);

  // Desktop, dark.
  await shot(page, "chat");

  await openModels(page);
  await settle(page);
  await shot(page, "models");
  await page.keyboard.press("Escape");
  await settle(page, 400);

  const opened = await clickFirst(page, [
    page.locator('[data-guide="tools"]'),
    page.getByRole("button", { name: /tools/i }),
  ]);
  if (opened) {
    await settle(page);
    await shot(page, "tools");
    await page.keyboard.press("Escape");
    await page.mouse.click(640, 120);
    await settle(page, 400);
  }

  // Settings → Usage.
  if (!(await clickFirst(page, [page.locator('[data-guide="user-settings"]:visible').last()])))
    await page.getByText("Sample User").first().click().catch(() => {});
  await settle(page, 900);
  await clickFirst(page, [
    page.locator('[data-guide="settings-tab-usage"]'),
    page.locator('[role="dialog"]').getByText(/^usage$/i),
  ]);
  await settle(page, 900);
  await shot(page, "usage");
  await page.keyboard.press("Escape");
  await settle(page, 600);

  await setDark(page, false);
  await settle(page, 500);
  await shot(page, "light");
  await setDark(page, true);

  await toggleSidebar(page);
  await settle(page, 900);
  await shot(page, "rail");
  await toggleSidebar(page);
  await settle(page, 600);

  // Phone, dark.
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(page, 1200);
  await page.evaluate(() =>
    document.querySelectorAll("*").forEach((el) => {
      if (el.scrollHeight > el.clientHeight + 40 && getComputedStyle(el).overflowY !== "visible")
        el.scrollTop = 0;
    }),
  );
  await shot(page, "mobile-chat");

  await toggleSidebar(page);
  {
    await settle(page, 900);
    await shot(page, "mobile-sidebar");
    await page.keyboard.press("Escape");
    // Close the drawer by tapping the dimmed page beside it.
    await page.mouse.click(382, 420);
    await settle(page, 700);
  }

  await openModels(page).catch(() => {});
  await settle(page);
  await shot(page, "mobile-models");
  await page.keyboard.press("Escape");

  await browser.close();
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
