import React from "react";
import { act, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import LiveSample from "../LiveSample";
import { SAMPLE_PEOPLE, samplePeople } from "../samplePersonas";
import { clearSampleFiles, type PersonaFile, type TemplateFile } from "../sample/sampleFiles";

// The page is in Spanish: its messages are the real Spanish ones.
jest.mock("next-intl", () => {
  const actual = jest.requireActual("next-intl");
  const messages = {
    app: jest.requireActual("../../../messages/es/app.json"),
    chat: jest.requireActual("../../../messages/es/chat.json"),
    common: jest.requireActual("../../../messages/es/common.json"),
    cv: jest.requireActual("../../../messages/es/cv.json"),
    jobs: jest.requireActual("../../../messages/es/jobs.json"),
    jobsForYou: jest.requireActual("../../../messages/es/jobsForYou.json"),
    marketing: jest.requireActual("../../../messages/es/marketing.json"),
    pages: jest.requireActual("../../../messages/es/pages.json"),
  };
  const translators = new Map<string, unknown>();
  const translatorFor = (namespace?: string) => {
    const key = namespace ?? "";
    if (!translators.has(key)) translators.set(key, actual.createTranslator({ locale: "es", messages, namespace }));
    return translators.get(key);
  };
  return { ...actual, useLocale: () => "es", useMessages: () => messages, useTranslations: translatorFor, useFormatter: () => actual.createFormatter({ locale: "es" }) };
});

jest.mock("@/components/dashboard/preview/IframeRenderer", () => {
  const Frame = (props: Record<string, unknown>) => <div data-testid="iframe-renderer">{props.renderedHtml as string}</div>;
  return { __esModule: true, default: Frame, IframeRenderer: Frame };
});
jest.mock("@/hooks/useIframeBridge", () => ({ useIframeBridge: () => ({ sendWriting: jest.fn(), sendEditModeToggle: jest.fn() }) }));
jest.mock("@/lib/swrFetchers", () => ({ ...jest.requireActual("@/lib/swrFetchers"), fetcherCvs: jest.fn() }));

const [ARJUN] = SAMPLE_PEOPLE;
const [ARJUN_ES] = samplePeople("es");
const TOKEN = "__CURRI_SAMPLE_PHOTO__";

const personaFile: PersonaFile = {
  persona: ARJUN.id,
  name: ARJUN.name,
  photo: "data:image/png;base64,PHOTO",
  photoToken: TOKEN,
  templates: [{ slug: "own", name: "Own" }],
  writes: [{ tool: "update_summary", label: "Escribiendo tu perfil adaptado", input: { summary: "x", user_facing_msg: "Escribiendo tu perfil adaptado" } }],
};
const templateFile: TemplateFile = {
  slug: "own",
  name: "Own",
  styleVariables: { typography: {}, colors: {}, layout: {} } as unknown as TemplateFile["styleVariables"],
  css: "",
  frames: ["<p>0</p>", "<p>1</p>"],
};

/** `spanish` false answers 404 to the Spanish files, as a locale whose files were never written. */
const mockFetch = (spanish: boolean) => {
  const fetchMock = jest.fn(async (url: string) => {
    if (!spanish && url.startsWith("/landing-sample/es/")) return { ok: false, status: 404, json: async () => null };
    const isTemplate = url.endsWith("/own.json");
    return { ok: true, status: 200, json: async () => (isTemplate ? templateFile : personaFile) };
  });
  (global as { fetch?: unknown }).fetch = fetchMock;
  return fetchMock;
};

const flush = async () => {
  for (let index = 0; index < 6; index += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
};

const renderSample = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <LiveSample />
    </ThemeProvider>
  );

describe("LiveSample in Spanish", () => {
  beforeEach(() => {
    clearSampleFiles();
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
  });

  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("plays the Spanish session over the Spanish files", async () => {
    const fetchMock = mockFetch(true);
    renderSample();
    await flush();

    expect(fetchMock.mock.calls.map(([url]) => url).sort()).toEqual([`/landing-sample/es/${ARJUN.id}.json`, `/landing-sample/es/${ARJUN.id}/own.json`].sort());
    const chat = screen.getByTestId("sample-chat-messages").textContent ?? "";
    expect(chat).toContain(`Adapta mi CV al puesto de ${ARJUN_ES.posting.title} en ${ARJUN_ES.posting.company}`);
    expect(screen.getByTestId("sample-app")).toHaveTextContent(`CV / ${ARJUN_ES.cvName}`);
    expect(screen.getByRole("button", { name: new RegExp(ARJUN_ES.role) })).toBeInTheDocument();
  });

  it("falls back to the English session when the language has no files", async () => {
    const fetchMock = mockFetch(false);
    renderSample();
    await flush();

    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).toContain(`/landing-sample/${ARJUN.id}.json`);
    expect(urls).toContain(`/landing-sample/${ARJUN.id}/own.json`);
    const chat = screen.getByTestId("sample-chat-messages").textContent ?? "";
    expect(chat).toContain(`Tailor my CV for the ${ARJUN.posting.title} role at ${ARJUN.posting.company}`);
    expect(screen.getByRole("button", { name: new RegExp(ARJUN.role) })).toBeInTheDocument();
  });
});
