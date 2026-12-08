import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AudioTextActions from "../AudioTextActions";

const mocks = vi.hoisted(() => ({
  loadFile: vi.fn(),
  transcribe: vi.fn(),
  translate: vi.fn(),
  missing: vi.fn(() => false),
  download: vi.fn(),
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock("../../../db", () => ({ loadFile: mocks.loadFile }));
vi.mock("../../../apis/agentEndpoints", () => ({
  transcribeAudioFile: mocks.transcribe,
  translateAudioFile: mocks.translate,
  isAudioServiceMissing: mocks.missing,
}));
vi.mock("../../../utils/download", () => ({ downloadBlob: mocks.download }));
vi.mock("../../../hooks/useToast", () => ({
  useToast: () => ({ notifySuccess: mocks.notifySuccess, notifyError: mocks.notifyError }),
}));

const audio = new File([new Uint8Array([1, 2])], "meeting.mp3", { type: "audio/mpeg" });

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset?.();
  mocks.missing.mockReturnValue(false);
  mocks.loadFile.mockResolvedValue(audio);
});

const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "Transcribe or translate" }));
const choose = async (label) => {
  openMenu();
  fireEvent.click(await screen.findByText(label));
};

describe("AudioTextActions", () => {
  it("lists the audio actions", async () => {
    render(<AudioTextActions fileId="f1" fileName="meeting.mp3" onResultFile={vi.fn()} />);
    openMenu();
    for (const label of [
      "Transcribe",
      "Transcribe with speakers",
      "Translate to English",
      "Download subtitles (SRT)",
      "Download subtitles (VTT)",
    ]) {
      expect(await screen.findByText(label)).toBeTruthy();
    }
  });

  it("attaches a speaker transcript as Markdown", async () => {
    mocks.transcribe.mockResolvedValue({ text: "SPEAKER_00: Hi", format: "verbose_json" });
    const onResultFile = vi.fn();
    render(<AudioTextActions fileId="f1" fileName="meeting.mp3" onResultFile={onResultFile} />);

    await choose("Transcribe with speakers");

    await waitFor(() => expect(onResultFile).toHaveBeenCalledTimes(1));
    expect(mocks.transcribe).toHaveBeenCalledWith(
      audio,
      expect.objectContaining({ name: "meeting.mp3", diarize: true }),
    );
    const file = onResultFile.mock.calls[0][0];
    expect(file.name).toBe("meeting.speakers.md");
    expect(file.type).toBe("text/markdown");
    expect(await file.text()).toBe(
      "# Transcript of meeting.mp3 (with speakers)\n\nSPEAKER_00: Hi\n",
    );
  });

  it("translates through the translation endpoint", async () => {
    mocks.translate.mockResolvedValue({ text: "Good morning", format: "json" });
    const onResultFile = vi.fn();
    render(<AudioTextActions fileId="f1" fileName="meeting.mp3" onResultFile={onResultFile} />);

    await choose("Translate to English");

    await waitFor(() => expect(onResultFile).toHaveBeenCalled());
    expect(mocks.transcribe).not.toHaveBeenCalled();
    expect(onResultFile.mock.calls[0][0].name).toBe("meeting.en.md");
  });

  it("downloads subtitles instead of attaching them", async () => {
    mocks.transcribe.mockResolvedValue({ text: "WEBVTT\n\n00:00.000 --> 00:01.000\nHi", format: "vtt" });
    const onResultFile = vi.fn();
    render(<AudioTextActions fileId="f1" fileName="meeting.mp3" onResultFile={onResultFile} />);

    await choose("Download subtitles (VTT)");

    await waitFor(() => expect(mocks.download).toHaveBeenCalledTimes(1));
    expect(mocks.transcribe).toHaveBeenCalledWith(audio, expect.objectContaining({ format: "vtt" }));
    expect(mocks.download.mock.calls[0][1]).toBe("meeting.vtt");
    expect(onResultFile).not.toHaveBeenCalled();
  });

  it("says when the deployment has no translation service", async () => {
    mocks.translate.mockRejectedValue(new Error("/audio/translations failed: 404"));
    mocks.missing.mockReturnValue(true);
    render(<AudioTextActions fileId="f1" fileName="meeting.mp3" onResultFile={vi.fn()} />);

    await choose("Translate to English");

    await waitFor(() =>
      expect(mocks.notifyError).toHaveBeenCalledWith(
        "Translation to English is not available on this deployment (the audio service does not offer /audio/translations).",
      ),
    );
  });

  it("shows progress while the service works", async () => {
    let resolve;
    mocks.transcribe.mockReturnValue(new Promise((done) => (resolve = done)));
    render(<AudioTextActions fileId="f1" fileName="meeting.mp3" onResultFile={vi.fn()} />);

    await choose("Transcribe");

    expect(await screen.findByText("Transcribing…")).toBeTruthy();
    resolve({ text: "done", format: "json" });
    await waitFor(() => expect(screen.queryByText("Transcribing…")).toBeNull());
  });
});
