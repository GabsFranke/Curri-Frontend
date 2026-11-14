import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { startFreeHref } from "@/components/public";
import { fetcherCvs } from "@/lib/swrFetchers";
import { markWords } from "@/components/dashboard/cv-workspace/jobKeywords";
import { createAppTheme } from "@/styles/theme";
import LiveSample from "../LiveSample";
import { SAMPLE_PEOPLE, type SamplePerson } from "../samplePersonas";
import { clearSampleFiles, type PersonaFile, type TemplateFile } from "../sample/sampleFiles";
import { buildRun, runMs, sampleKeywords } from "../sample/sampleRun";

/** The IframeRenderer stands in for the page: jsdom cannot run its controller, so what reaches it is what is asserted. */
const mockFrame: { props: Record<string, unknown> | null; htmls: string[] } = { props: null, htmls: [] };
jest.mock("@/components/dashboard/preview/IframeRenderer", () => {
  const Frame = (props: Record<string, unknown>) => {
    mockFrame.props = props;
    if (mockFrame.htmls.at(-1) !== props.renderedHtml) mockFrame.htmls.push(props.renderedHtml as string);
    return <div data-testid="iframe-renderer" data-inline={String(props.enableInlineEdit)}>{props.placeholder as React.ReactNode}</div>;
  };
  return { __esModule: true, default: Frame, IframeRenderer: Frame };
});

const mockBridge = { sendWriting: jest.fn(), sendEditModeToggle: jest.fn() };
jest.mock("@/hooks/useIframeBridge", () => ({ useIframeBridge: () => mockBridge }));

jest.mock("@/lib/swrFetchers", () => ({ ...jest.requireActual("@/lib/swrFetchers"), fetcherCvs: jest.fn() }));

const PHOTO = "data:image/png;base64,PHOTO";
const TOKEN = "__CURRI_SAMPLE_PHOTO__";

const personaFixture = (person: SamplePerson): PersonaFile => ({
  persona: person.id,
  name: person.name,
  photo: PHOTO,
  photoToken: TOKEN,
  templates: [
    { slug: `own-${person.id}`, name: "Own" },
    { slug: "alt-a", name: "Alt A" },
    { slug: "alt-b", name: "Alt B" },
  ],
  writes: [
    { tool: "update_summary", label: "Writing your tailored summary", input: { summary: "x", user_facing_msg: "Writing your tailored summary" } },
    { tool: "add_experience_item", label: "Adding your experience", input: { experience_item: {}, user_facing_msg: "Adding your experience" } },
    { tool: "add_skill_category", label: "Adding skills", input: { skill_category: {}, user_facing_msg: "Adding skills" } },
  ],
});

const templateFixture = (slug: string): TemplateFile => ({
  slug,
  name: slug,
  styleVariables: { typography: { slug }, colors: {}, layout: {} },
  css: `/* ${slug} */`,
  frames: [0, 1, 2, 3].map((index) => `<p>${slug}:${index}:${TOKEN}</p>`),
});

const fetchMock = jest.fn(async (url: string) => {
  const match = /^\/landing-sample\/([^/]+?)(?:\/([^/]+))?\.json$/.exec(url);
  const person = SAMPLE_PEOPLE.find((candidate) => candidate.id === match?.[1]);
  if (!match || !person) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => (match[2] ? templateFixture(match[2]) : personaFixture(person)) };
});

const [ARJUN, AMARA] = SAMPLE_PEOPLE;
const ownSlug = (person: SamplePerson) => `own-${person.id}`;
const lastFrameIndex = personaFixture(ARJUN).writes.length;

const renderSample = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <LiveSample />
    </ThemeProvider>
  );

const app = () => screen.getByTestId("sample-app");
const chatText = () => screen.getByTestId("sample-chat-messages").textContent ?? "";
const frameProps = () => mockFrame.props as { renderedHtml: string; styles: { typography: { slug: string } }; baseCSS: string; additionalCSS: string; enableInlineEdit: boolean };

const preferReducedMotion = () => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
};

/** A phone (every max-width query matches) with reduced motion, so the run shows its end. */
const onPhone = () => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: query.includes("max-width") || query === "(prefers-reduced-motion: reduce)",
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
};

/** Lets the files load and the effects that wait on them run. */
const flush = async () => {
  for (let index = 0; index < 4; index += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
};

/** Plays `ms` of fake time in 50ms slices, letting the run's awaits run between slices. */
const advance = async (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    await act(async () => {
      jest.advanceTimersByTime(50);
    });
  }
};

/** An IntersectionObserver whose reports the test makes: `report(ratio)` tells every observer that share is in view. */
const mockIntersection = () => {
  const callbacks: IntersectionObserverCallback[] = [];
  (window as { IntersectionObserver?: unknown }).IntersectionObserver = jest.fn((callback: IntersectionObserverCallback) => {
    callbacks.push(callback);
    return { observe: jest.fn(), disconnect: jest.fn() };
  });
  return (ratio: number) =>
    act(() => {
      callbacks.forEach((callback) =>
        callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry], {} as IntersectionObserver)
      );
    });
};

/** Time enough to play `person`'s run with the fixture's writes: each step waits for a frame, so it takes longer than its delays. */
const runTime = (person: SamplePerson) => Math.round(runMs(buildRun(person, personaFixture(person))) * 1.4);

/** The run's end: the turn done with its work line, the result card, the CV on its last frame and editable, the Job tab scored. */
const expectEnd = (person: SamplePerson, slug = ownSlug(person), frame = lastFrameIndex) => {
  expect(chatText()).toContain(`Tailor my CV for the ${person.posting.title} role at ${person.posting.company}`);
  expect(chatText()).toMatch(/Worked \d+s · \d+ steps · \$0\.50/);
  expect(screen.getByTestId("result-card")).toBeInTheDocument();
  expect(frameProps().renderedHtml).toBe(`<p>${slug}:${frame}:${PHOTO}</p>`);
  expect(frameProps().enableInlineEdit).toBe(true);
  expect(screen.getByRole("img", { name: new RegExp(`^${person.posting.match}%`) })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-disabled", "true");
};

/** The run's first moment: nothing in the chat, the empty page (the first frame), nothing scored or editable. */
const expectStart = (person: SamplePerson) => {
  expect(chatText()).toBe("");
  expect(frameProps().renderedHtml).toBe(`<p>${ownSlug(person)}:0:${PHOTO}</p>`);
  expect(frameProps().enableInlineEdit).toBe(false);
  expect(screen.queryByRole("img", { name: new RegExp(`^${person.posting.match}%`) })).toBeNull();
  expect(screen.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-disabled", "false");
};

describe("LiveSample", () => {
  beforeEach(() => {
    clearSampleFiles();
    fetchMock.mockClear();
    mockBridge.sendWriting.mockClear();
    mockBridge.sendEditModeToggle.mockClear();
    (fetcherCvs as jest.Mock).mockClear();
    mockFrame.props = null;
    mockFrame.htmls = [];
    (global as { fetch?: unknown }).fetch = fetchMock;
  });

  afterEach(() => {
    jest.useRealTimers();
    delete (window as { matchMedia?: unknown }).matchMedia;
    delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
  });

  it("shows the run's end without playing it under reduced motion, from the persona's files only", async () => {
    preferReducedMotion();
    renderSample();
    await flush();

    expectEnd(ARJUN);
    expect(screen.getByRole("button", { name: /^Arjun Mehta/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Amara Nwosu/ })).toHaveAttribute("aria-pressed", "false");
    expect(app()).toHaveTextContent(`CVs / ${ARJUN.posting.title} at ${ARJUN.posting.company}`);
    // Only the persona's file and its own template are read.
    expect(fetchMock.mock.calls.map(([url]) => url).sort()).toEqual([`/landing-sample/${ARJUN.id}.json`, `/landing-sample/${ARJUN.id}/${ownSlug(ARJUN)}.json`].sort());
  });

  it("reads no file and loads no pane until the section is near the viewport", async () => {
    preferReducedMotion();
    const report = mockIntersection();
    renderSample();
    await flush();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId("sample-chat-messages")).toBeNull();
    expect(screen.queryByTestId("iframe-renderer")).toBeNull();

    report(0.1);
    await flush();

    expect(fetchMock).toHaveBeenCalledWith(`/landing-sample/${ARJUN.id}.json`);
    expectEnd(ARJUN);
  });

  it("hands the page the template's styles and CSS, and the photo in place of its token", async () => {
    preferReducedMotion();
    renderSample();
    await flush();

    expect(frameProps().styles).toEqual(templateFixture(ownSlug(ARJUN)).styleVariables);
    expect(frameProps().baseCSS).toBe(`/* ${ownSlug(ARJUN)} */`);
    expect(frameProps().additionalCSS).toBe("");
    expect(frameProps().renderedHtml).not.toContain(TOKEN);
    expect(frameProps().renderedHtml).toContain(PHOTO);
  });

  it("makes no request but the sample's files: the result card reads the CV list from the sample's own", async () => {
    preferReducedMotion();
    renderSample();
    await flush();

    const card = screen.getByTestId("result-card");
    expect(within(card).getByText(`${ARJUN.posting.title} at ${ARJUN.posting.company}`)).toBeInTheDocument();
    expect(fetcherCvs).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls.every(([url]) => String(url).startsWith("/landing-sample/"))).toBe(true);
    expect(within(card).getByRole("link", { name: "Open CV" })).toHaveAttribute("href", startFreeHref("en"));
  });

  it("opens and closes the Fold of the finished turn", async () => {
    preferReducedMotion();
    renderSample();
    await flush();

    const fold = screen.getByTestId("fold");
    expect(fold).toHaveAttribute("data-open", "false");
    fireEvent.click(within(fold).getAllByRole("button")[0]);
    expect(fold).toHaveAttribute("data-open", "true");
    expect(within(fold).getByText("Plan")).toBeInTheDocument();
    fireEvent.click(within(fold).getAllByRole("button")[0]);
    expect(fold).toHaveAttribute("data-open", "false");
  });

  it("lists the requirements with their marks and notes in the Job tab once scored", async () => {
    preferReducedMotion();
    renderSample();
    await flush();

    const met = ARJUN.posting.requirements.filter((requirement) => requirement.status === "met").length;
    expect(screen.getByRole("heading", { level: 2, name: ARJUN.posting.title })).toBeInTheDocument();
    expect(screen.getByText(ARJUN.posting.meta)).toBeInTheDocument();
    expect(screen.getByText("Requirements you meet")).toBeInTheDocument();
    expect(screen.getByText(`${met}/${ARJUN.posting.requirements.length}`)).toBeInTheDocument();
    expect(screen.getByText(ARJUN.posting.requirements[5].note)).toBeInTheDocument();
    expect(app().querySelectorAll("li[data-status]")).toHaveLength(ARJUN.posting.requirements.length);
    expect(app().querySelectorAll("li[data-status='missing']")).toHaveLength(1);
  });

  it("starts once 35% of the sample is in view, and pauses only once none of it is", async () => {
    jest.useFakeTimers();
    const report = mockIntersection();
    renderSample();
    await flush();

    report(0.2);
    await flush();
    expectEnd(ARJUN);

    report(0.4);
    await flush();
    expectStart(ARJUN);
    await advance(2500);
    expect(chatText()).toContain(`Tailor my CV for the ${ARJUN.posting.title} role`);

    // Mostly scrolled away, it goes on.
    report(0.1);
    const partly = chatText();
    await advance(1500);
    expect(chatText()).not.toBe(partly);

    report(0);
    // The work line's own clock ticks on its timer; the run stands still.
    const still = () => app().innerHTML.replace(/\d+:\d{2}/g, "");
    const hidden = still();
    await advance(runTime(ARJUN));
    expect(still()).toBe(hidden);

    report(0.1);
    await advance(runTime(ARJUN));
    expectEnd(ARJUN);
  }, 60000);

  it("shows the empty page, not the finished CV, from the moment a run starts, also the first run", async () => {
    jest.useFakeTimers();
    const report = mockIntersection();
    renderSample();
    await flush();
    report(0.1);
    await flush();
    const end =`<p>${ownSlug(ARJUN)}:${lastFrameIndex}:${PHOTO}</p>`;
    expect(mockFrame.htmls.at(-1)).toBe(end);

    report(0.4);
    await flush();
    await advance(1500);

    // The first page sent after the run starts is the empty one.
    expect(mockFrame.htmls.slice(mockFrame.htmls.indexOf(end) + 1)[0]).toBe(`<p>${ownSlug(ARJUN)}:0:${PHOTO}</p>`);
    expect(frameProps().renderedHtml).toBe(`<p>${ownSlug(ARJUN)}:0:${PHOTO}</p>`);
  }, 60000);

  it("plays through: the Job tab scores, the CV is created and written to its last frame, and the page is told when Curri writes", async () => {
    jest.useFakeTimers();
    renderSample();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await flush();
    expectStart(ARJUN);
    expect(screen.queryByText("Requirements you meet")).toBeNull();
    expect(app().querySelectorAll("li[data-status]")).toHaveLength(0);

    const seen = new Set<string>();
    const frames: string[] = [];
    for (let elapsed = 0; elapsed < runTime(ARJUN) + 500; elapsed += 50) {
      await advance(50);
      if (screen.queryByText("Requirements you meet")) seen.add("scored");
      const html = frameProps().renderedHtml;
      if (html && frames.at(-1) !== html) frames.push(html);
    }

    expect(seen.has("scored")).toBe(true);
    expect(frames).toEqual([0, 1, 2, 3].map((index) => `<p>${ownSlug(ARJUN)}:${index}:${PHOTO}</p>`));
    expectEnd(ARJUN);
    const marks = markWords(sampleKeywords(ARJUN));
    expect(mockBridge.sendWriting).toHaveBeenCalledWith(true, marks);
    expect(mockBridge.sendWriting).toHaveBeenLastCalledWith(false, marks);
  }, 60000);

  it("keeps the focus on Pause when the run ends under it, and it does nothing then", async () => {
    jest.useFakeTimers();
    renderSample();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await flush();
    const pause = screen.getByRole("button", { name: "Pause" });
    pause.focus();

    await advance(runTime(ARJUN) + 500);

    expectEnd(ARJUN);
    expect(pause).toHaveFocus();
    fireEvent.click(pause);
    expect(app()).not.toHaveAttribute("data-paused");
    expect(screen.getByRole("button", { name: "Pause" })).toBe(pause);
  }, 60000);

  it("stops on Pause and goes on from the same step on Play", async () => {
    jest.useFakeTimers();
    renderSample();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await flush();
    await advance(2500);
    expect(chatText()).toContain("Tailor my CV");

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(app()).toHaveAttribute("data-paused");
    const paused = chatText();
    await advance(runTime(ARJUN));
    expect(chatText()).toBe(paused);

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(app()).not.toHaveAttribute("data-paused");
    await advance(runTime(ARJUN) + 500);
    expectEnd(ARJUN);
  }, 60000);

  it("shows another person's run end when picked under reduced motion, and that person's own files", async () => {
    preferReducedMotion();
    renderSample();
    await flush();

    fireEvent.click(screen.getByRole("button", { name: /^Amara Nwosu/ }));
    await flush();

    expect(screen.getByRole("button", { name: /^Amara Nwosu/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Arjun Mehta/ })).toHaveAttribute("aria-pressed", "false");
    expect(app()).toHaveTextContent(`CVs / ${AMARA.posting.title} at ${AMARA.posting.company}`);
    expectEnd(AMARA);
    expect(screen.getByText(/^A recorded session with sample data\. Amara Nwosu/)).toHaveTextContent(AMARA.posting.title);
    expect(fetchMock).toHaveBeenCalledWith(`/landing-sample/${AMARA.id}.json`);
  });

  it("plays a person's run from the start when picked", async () => {
    jest.useFakeTimers();
    renderSample();
    await flush();

    fireEvent.click(screen.getByRole("button", { name: /^Amara Nwosu/ }));
    await flush();
    expectStart(AMARA);

    await advance(runTime(AMARA) + 500);
    expectEnd(AMARA);
  }, 60000);

  it("switches the template from Design at any time, at the same frame, and loads it on demand", async () => {
    preferReducedMotion();
    renderSample();
    await flush();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("alt-a"))).toBe(false);

    fireEvent.click(screen.getByRole("tab", { name: "Design" }));
    const group = screen.getByRole("radiogroup", { name: "Template" });
    const tiles = within(group).getAllByRole("radio");
    expect(tiles.map((tile) => tile.textContent)).toEqual(["Own", "Alt A", "Alt B"]);
    expect(tiles[0]).toHaveAttribute("aria-checked", "true");
    expect(tiles[1].querySelector("img")).toHaveAttribute("src", `/landing-sample/${ARJUN.id}/alt-a.webp`);

    fireEvent.click(tiles[1]);
    await flush();

    expect(within(group).getAllByRole("radio")[1]).toHaveAttribute("aria-checked", "true");
    expect(fetchMock).toHaveBeenCalledWith(`/landing-sample/${ARJUN.id}/alt-a.json`);
    expect(frameProps().styles.typography.slug).toBe("alt-a");
    expect(frameProps().renderedHtml).toBe(`<p>alt-a:${lastFrameIndex}:${PHOTO}</p>`);

    fireEvent.keyDown(group, { key: "ArrowRight" });
    await flush();
    expect(frameProps().styles.typography.slug).toBe("alt-b");
  });

  it("keeps playing when a template is picked mid-run", async () => {
    jest.useFakeTimers();
    renderSample();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await flush();
    await advance(8000);
    fireEvent.click(screen.getByRole("tab", { name: "Design" }));
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Template" })).getAllByRole("radio")[2]);
    await flush();
    expect(frameProps().styles.typography.slug).toBe("alt-b");

    await advance(runTime(ARJUN));

    fireEvent.click(screen.getByRole("tab", { name: "Job" }));
    expectEnd(ARJUN, "alt-b");
  }, 60000);

  it("shows the run's end on Replay under reduced motion, back on the person's own template", async () => {
    preferReducedMotion();
    renderSample();
    await flush();
    fireEvent.click(screen.getByRole("tab", { name: "Design" }));
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Template" })).getAllByRole("radio")[1]);
    await flush();

    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await flush();

    expectEnd(ARJUN);
    expect(screen.getByRole("tab", { name: "Job" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens a line for editing in the page only once the run is over", async () => {
    jest.useFakeTimers();
    renderSample();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await flush();
    await advance(3000);
    expect(frameProps().enableInlineEdit).toBe(false);

    await advance(runTime(ARJUN));
    expect(frameProps().enableInlineEdit).toBe(true);

    const props = mockFrame.props as { onElementClick: (payload: { elementId: string }) => void; onEditSave: (id: string) => void };
    act(() => props.onElementClick({ elementId: "summary" }));
    expect(mockBridge.sendEditModeToggle).toHaveBeenLastCalledWith("summary", true);
    act(() => props.onEditSave("summary"));
    expect(mockBridge.sendEditModeToggle).toHaveBeenLastCalledWith("summary", false);
  }, 60000);

  it("describes the session to screen readers and words the section as designed", async () => {
    renderSample();
    await flush();

    expect(screen.getByRole("heading", { level: 2, name: "Watch Curri tailor a CV." })).toBeInTheDocument();
    expect(screen.getByText(/^Curri reads the job and the profile, then writes the CV in a real template\./)).toBeInTheDocument();
    expect(screen.getByText(/^A recorded session with sample data\. Arjun Mehta/)).toHaveTextContent("Estimated cost: $0.50 with Claude Sonnet.");
    expect(screen.getByText(/^A recorded session with sample data, sped up: no AI runs here\. The cost is our estimate for one CV with Claude Sonnet\./)).toBeInTheDocument();
    expect(screen.getByText("Click any line of the CV to edit it.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Arjun Mehta/ })).toHaveTextContent(/^Arjun Mehta\s+· Backend engineer$/);
  });

  it("docks the chat over the CV on a phone, and its handle collapses it to its first row and opens it again", async () => {
    onPhone();
    renderSample();
    await flush();

    const handle = screen.getByRole("button", { name: "Chat" });
    const chat = screen.getByRole("region", { name: "Chat" });
    expect(handle).toHaveAttribute("aria-expanded", "true");
    expect(chat).not.toHaveAttribute("data-collapsed");

    fireEvent.click(handle);
    expect(handle).toHaveAttribute("aria-expanded", "false");
    expect(chat).toHaveAttribute("data-collapsed");
    expect(screen.queryByText("Ask Curri to change anything…")).toBeNull();

    fireEvent.click(handle);
    expect(handle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Ask Curri to change anything…")).toBeInTheDocument();
  });

  it("reports a failed read in the caption instead of failing", async () => {
    fetchMock.mockImplementationOnce(async () => ({ ok: false, status: 500, json: async () => null }));
    renderSample();
    await flush();

    expect(screen.getByText(/The sample files could not be loaded\./)).toBeInTheDocument();
    expect(screen.getByTestId("sample-app")).toBeInTheDocument();
  });
});
