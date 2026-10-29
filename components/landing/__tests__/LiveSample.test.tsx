import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import LiveSample from "../LiveSample";
import { SAMPLE_JOBS, type SampleJob } from "../heroData";
import { sessionFor } from "../sampleSession";

const [BLOOM, LEDGERLINE, OPENSHELF] = SAMPLE_JOBS;

/** Playing time of `job`'s session, with room for each step to end up to a slice late. */
const sessionMs = (job: SampleJob) => sessionFor(job).reduce((total, step) => total + step.delay + 100, 0);

const renderSample = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <LiveSample />
    </ThemeProvider>
  );

const app = () => screen.getByTestId("sample-app");
const cv = () => screen.getByRole("article", { name: "Sample CV" });
const chat = () => app().querySelector("aside.chat") as HTMLElement;
const editableLines = () => cv().querySelectorAll('[contenteditable="true"]');
const summaryLine = (job: SampleJob) => within(cv()).getByText(job.cv.summary.slice(0, 20), { exact: false });

const preferReducedMotion = () => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
};

/**
 * Plays `ms` of fake time in 50ms slices, letting the session's awaits run
 * between slices (one async advance yields to the real event loop on every
 * animation frame, which is slow).
 */
const advance = async (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    await act(async () => {
      jest.advanceTimersByTime(50);
    });
  }
};

/** The session's end for `job`: the CV written and marked, the plan done with its costs, the lines editable. */
const expectFinalState = (job: SampleJob, template = "Classic") => {
  expect(cv().querySelectorAll(".pending")).toHaveLength(0);
  expect(cv().querySelectorAll(".m")).toHaveLength(job.total);
  expect(cv().querySelectorAll(".m.hit")).toHaveLength(job.total);
  expect(cv()).toHaveTextContent(job.cv.title);
  expect(cv()).toHaveTextContent(job.cv.skills);
  expect(chat()).toHaveTextContent(`Tailor my CV for the ${job.title} role at ${job.company}`);
  expect(chat()).toHaveTextContent(job.note);
  expect(chat()).toHaveTextContent("Plan3/3");
  expect(chat()).toHaveTextContent(`${job.requirements.length} requirements$0.08`);
  expect(chat()).toHaveTextContent(`${job.total} of ${job.total} matched$0.14`);
  expect(chat()).toHaveTextContent(`${template} template$0.24`);
  expect(chat()).toHaveTextContent("Costs are estimates with GLM.");
  expect(within(chat()).getByText("$4.54")).toBeInTheDocument();
  // The title, the summary, four bullets and the skills.
  expect(editableLines()).toHaveLength(7);
  expect(screen.getByRole("button", { name: "Pause" })).toBeDisabled();
};

/** The session's first moment: every CV section a skeleton, an empty chat, nothing editable. */
const expectFirstFrame = () => {
  expect(cv().querySelectorAll(".pending")).toHaveLength(5);
  expect(chat().querySelector(".msgs")).toBeEmptyDOMElement();
  expect(within(chat()).getByText("$5.00")).toBeInTheDocument();
  expect(editableLines()).toHaveLength(0);
  expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
};

describe("LiveSample", () => {
  afterEach(() => {
    jest.useRealTimers();
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("shows the session's end without playing it under reduced motion", () => {
    preferReducedMotion();
    renderSample();

    expectFinalState(BLOOM);
    expect(screen.getByRole("button", { name: /^Bloom Health Tech/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Replay" })).toBeEnabled();
  });

  it("writes the CV without tracked changes, and describes the session to screen readers", () => {
    renderSample();

    expect(app().querySelector("del, ins")).toBeNull();
    expect(app()).not.toHaveTextContent("Suggested changes");
    expect(chat()).toHaveAttribute("aria-hidden", "true");
    expect(app().querySelector(".rail")).toHaveAttribute("aria-hidden", "true");
    expect(cv().querySelectorAll("h1, h2, h3, h4, h5, h6")).toHaveLength(0);
    expect([...cv().querySelectorAll(".cv-h")].map((title) => title.textContent)).toEqual([
      "Summary",
      "Experience",
      "Skills",
      "Education",
    ]);
    expect(screen.getByRole("heading", { level: 2, name: "Watch Curri tailor a CV." })).toBeInTheDocument();
    expect(screen.getByText(/^Curri scores the posting, then writes the CV from your profile\./)).toBeInTheDocument();
    expect(
      screen.getByText(/^A recorded session with sample data\. Maya Patel asks Curri to tailor her CV for the Junior Frontend Engineer role at Bloom Health Tech\./)
    ).toHaveTextContent("Estimated cost: $0.46 with GLM.");
  });

  it("shows another job's end when it is picked under reduced motion", () => {
    preferReducedMotion();
    renderSample();

    fireEvent.click(screen.getByRole("button", { name: /^Ledgerline/ }));

    expect(screen.getByRole("button", { name: /^Ledgerline/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Bloom Health Tech/ })).toHaveAttribute("aria-pressed", "false");
    expect(app()).toHaveTextContent("My CVs / Ledgerline");
    expectFinalState(LEDGERLINE);
    expect(screen.getByText(/^A recorded session with sample data\./)).toHaveTextContent("UI Engineer role at Ledgerline");
  });

  it("plays a job's session from the start when it is picked", async () => {
    jest.useFakeTimers();
    renderSample();

    fireEvent.click(screen.getByRole("button", { name: /^OpenShelf/ }));

    expect(app()).toHaveTextContent("My CVs / OpenShelf");
    expectFirstFrame();

    await advance(sessionMs(OPENSHELF));

    expectFinalState(OPENSHELF);
  });

  it("restyles the paper with the template switch", () => {
    renderSample();
    expect(cv()).toHaveAttribute("data-template", "classic");

    fireEvent.click(screen.getByRole("button", { name: "Modern" }));

    expect(cv()).toHaveAttribute("data-template", "modern");
    expect(screen.getByRole("button", { name: "Modern" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Classic" })).toHaveAttribute("aria-pressed", "false");
    expectFinalState(BLOOM, "Modern");

    fireEvent.click(screen.getByRole("button", { name: "Compact" }));

    expect(cv()).toHaveAttribute("data-template", "compact");
    expect(chat()).toHaveTextContent("Compact template$0.24");
  });

  it("restarts the session on Replay and plays it to the end", async () => {
    jest.useFakeTimers();
    renderSample();
    expectFinalState(BLOOM);

    fireEvent.click(screen.getByRole("button", { name: "Replay" }));

    expectFirstFrame();

    // Reading the posting is done: the CV has its title, the sections are still skeletons.
    await advance(4000);
    expect(chat()).toHaveTextContent("Plan1/3");
    expect(within(chat()).getByText("$4.92")).toBeInTheDocument();
    expect(cv().querySelector(".cv-title")).not.toHaveClass("pending");
    expect(cv().querySelectorAll("section.pending")).toHaveLength(4);

    await advance(sessionMs(BLOOM));

    expectFinalState(BLOOM);
  });

  it("stops on Pause and goes on from the same step on Play", async () => {
    jest.useFakeTimers();
    renderSample();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await advance(2500);
    expect(chat()).toHaveTextContent(`Tailor my CV for the ${BLOOM.title} role at ${BLOOM.company}`);

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(app()).toHaveAttribute("data-paused");
    const paused = app().innerHTML;
    await advance(sessionMs(BLOOM));

    expect(app().innerHTML).toBe(paused);

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(app()).not.toHaveAttribute("data-paused");
    await advance(sessionMs(BLOOM));

    expectFinalState(BLOOM);
  });

  it("lets the visitor edit the CV's lines once the session ends, until it starts over", () => {
    jest.useFakeTimers();
    renderSample();
    const summary = summaryLine(BLOOM);
    expect(summary).toHaveAttribute("contenteditable", "true");
    expect(cv().querySelector(".cv-title")).toHaveAttribute("contenteditable", "true");

    summary.textContent = "My own summary.";
    fireEvent.input(summary);
    fireEvent.click(screen.getByRole("button", { name: "Compact" }));

    // Switching the template keeps the edit.
    expect(within(cv()).getByText("My own summary.")).toBe(summary);

    fireEvent.click(screen.getByRole("button", { name: "Replay" }));

    // A replay starts from Curri's CV again, and nothing can be edited while it plays.
    expect(within(cv()).queryByText("My own summary.")).toBeNull();
    expect(summaryLine(BLOOM)).not.toHaveAttribute("contenteditable");
    expect(editableLines()).toHaveLength(0);
  });
});
