import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../e2ee/fetch", () => ({
  e2eeFetch: (input: RequestInfo, init?: RequestInit) =>
    (globalThis.fetch as typeof fetch)(input, init),
}));

import {
  EndpointError,
  audioResultText,
  isAudioServiceMissing,
  transcribeAudio,
  transcribeAudioFile,
  translateAudioFile,
} from "../agentEndpoints";

type Call = { url: string; form: FormData };

function stubFetch(response: () => Response) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), form: init.body as FormData });
      return response();
    }),
  );
  return calls;
}

const fields = (form: FormData) =>
  Object.fromEntries(
    [...form.entries()].filter(([name]) => name !== "file").map(([name, value]) => [name, String(value)]),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("transcribeAudioFile", () => {
  it("sends the file with model and json format by default", async () => {
    const calls = stubFetch(() => Response.json({ text: "Hello there" }));
    const audio = new File([new Uint8Array([1, 2, 3])], "talk.mp3", { type: "audio/mpeg" });

    const result = await transcribeAudioFile(audio);

    expect(calls[0].url).toMatch(/\/audio\/transcriptions$/);
    expect(fields(calls[0].form)).toEqual({ model: "whisper", response_format: "json" });
    const sent = calls[0].form.get("file") as File;
    expect(sent.name).toBe("talk.mp3");
    expect(result).toMatchObject({ text: "Hello there", format: "json" });
  });

  it("asks for speakers with verbose_json and joins the segments per speaker", async () => {
    const calls = stubFetch(() =>
      Response.json({
        text: "Hi. How are you? Fine.",
        segments: [
          { speaker: "SPEAKER_00", text: " Hi." },
          { speaker: "SPEAKER_00", text: "How are you?" },
          { speaker: "SPEAKER_01", text: "Fine." },
        ],
      }),
    );

    const result = await transcribeAudioFile(new Uint8Array([1]), {
      name: "meeting.wav",
      diarize: true,
      language: "de",
      prompt: "GWDG",
    });

    expect(fields(calls[0].form)).toEqual({
      model: "whisper",
      response_format: "verbose_json",
      diarize: "true",
      language: "de",
      prompt: "GWDG",
    });
    expect(result.text).toBe("SPEAKER_00: Hi. How are you?\nSPEAKER_01: Fine.");
  });

  it("returns subtitle formats as text", async () => {
    const srt = "1\n00:00:00,000 --> 00:00:01,000\nHello\n";
    const calls = stubFetch(() => new Response(srt, { headers: { "content-type": "text/plain" } }));

    const result = await transcribeAudioFile(new Uint8Array([1]), { name: "a.mp3", format: "srt" });

    expect(fields(calls[0].form).response_format).toBe("srt");
    expect(result).toEqual({ text: srt, format: "srt" });
  });

  it("reports a missing service with its status", async () => {
    stubFetch(() => Response.json({ detail: "Unknown model/service" }, { status: 404 }));

    const error = await transcribeAudioFile(new Uint8Array([1]), { name: "a.mp3" }).catch((e) => e);

    expect(error).toBeInstanceOf(EndpointError);
    expect(error.status).toBe(404);
    expect(isAudioServiceMissing(error)).toBe(true);
    expect(isAudioServiceMissing(new Error("network"))).toBe(false);
  });
});

describe("translateAudioFile", () => {
  it("posts to /audio/translations with the same fields", async () => {
    const calls = stubFetch(() => Response.json({ text: "Good morning" }));

    const result = await translateAudioFile(new Uint8Array([1]), { name: "fr.mp3", format: "vtt" });

    expect(calls[0].url).toMatch(/\/audio\/translations$/);
    expect(fields(calls[0].form)).toEqual({ model: "whisper", response_format: "vtt" });
    expect(result.format).toBe("vtt");
  });
});

describe("transcribeAudio (agent tool)", () => {
  it("translates and labels speakers on request", async () => {
    const calls = stubFetch(() =>
      Response.json({ segments: [{ speaker: "A", text: "Hello" }] }),
    );

    const text = await transcribeAudio(new Uint8Array([1]), "x.mp3", undefined, {
      translate: true,
      diarize: true,
    });

    expect(calls[0].url).toMatch(/\/audio\/translations$/);
    expect(fields(calls[0].form).diarize).toBe("true");
    expect(text).toBe("A: Hello");
  });
});

describe("audioResultText", () => {
  it("falls back to the plain text without speakers", () => {
    expect(audioResultText({ text: "plain", segments: [{ text: "x" }] }, true)).toBe("plain");
    expect(audioResultText({ segments: [{ text: "a " }, { text: " b" }] })).toBe("a b");
    expect(audioResultText(null)).toBe("");
  });
});
