import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import LiveSample from "../LiveSample";
import { SAMPLE_CHANGES, SAMPLE_MESSAGES, SAMPLE_SESSION } from "../sampleSession";

/** Playing time of the whole session, with room for each step to end up to a slice late. */
const SESSION_MS = SAMPLE_SESSION.reduce((total, step) => total + step.delay + 100, 0);

const renderSample = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <LiveSample />
    </ThemeProvider>
  );

const app = () => screen.getByTestId("sample-app");

/**
 * The elements of the frame showing `text`. Text that is laid out but not shown yet
 * (a chat message not sent, a CV line's other version) sits inside `.gone`.
 */
const shown = (text: string) => within(app()).queryAllByText(text).filter((element) => !element.closest(".gone"));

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

/** The session's end: the posting scored, three messages, the summary accepted, two changes left to review. */
const expectFinalState = () => {
  expect(within(app()).getByRole("img", { hidden: true, name: "78% Strong match" })).toBeInTheDocument();
  expect(shown(SAMPLE_MESSAGES[0].text)).toHaveLength(1);
  expect(shown(SAMPLE_MESSAGES[2].text)).toHaveLength(1);
  expect(app()).toHaveTextContent("Estimated cost: $0.46 with GLM");
  expect(app()).toHaveTextContent("3/3 steps complete");
  expect(app()).toHaveTextContent("Suggested changes 2");
  // The accepted summary stays rewritten on the CV, unmarked. An open change shows its old
  // text struck out in the list and its new text in the list and, marked, on the CV.
  expect(shown(SAMPLE_CHANGES[0].after)).toHaveLength(1);
  expect(shown(SAMPLE_CHANGES[0].after)[0]).not.toHaveClass("changed");
  expect(shown(SAMPLE_CHANGES[0].before)).toHaveLength(0);
  expect(shown(SAMPLE_CHANGES[1].after)).toHaveLength(2);
  expect(shown(SAMPLE_CHANGES[1].after)[1]).toHaveClass("changed");
  expect(shown(SAMPLE_CHANGES[1].before)).toEqual([expect.objectContaining({ tagName: "DEL" })]);
};

describe("LiveSample", () => {
  afterEach(() => {
    jest.useRealTimers();
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("shows the session's end without playing it under reduced motion", () => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));

    renderSample();

    expectFinalState();
    expect(screen.getByRole("button", { name: "Pause" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Replay" })).toBeEnabled();
  });

  it("hides the playback from screen readers and describes it in words", () => {
    renderSample();

    expect(app()).toHaveAttribute("aria-hidden", "true");
    expect(app()).toHaveAttribute("inert");
    const paper = app().querySelector("article.cv") as HTMLElement;
    expect(paper.querySelectorAll("h1, h2, h3, h4, h5, h6")).toHaveLength(0);
    expect([...paper.querySelectorAll(".cv-h")].map((title) => title.textContent)).toEqual(["Summary", "Experience", "Skills", "Education"]);
    expect(screen.getByRole("heading", { level: 2, name: "Watch Curri tailor a CV." })).toBeInTheDocument();
    expect(
      screen.getByText(/^A recorded session with sample data\. Curri scores the Junior Frontend Engineer posting/)
    ).toHaveTextContent("Maya accepts the summary change. Estimated cost: $0.46 with GLM.");
  });

  it("restarts the session on Replay and plays it to the end", async () => {
    jest.useFakeTimers();
    renderSample();
    expectFinalState();

    fireEvent.click(screen.getByRole("button", { name: "Replay" }));

    expect(shown(SAMPLE_MESSAGES[0].text)).toHaveLength(0);
    expect(shown(SAMPLE_CHANGES[0].before)).toHaveLength(1);
    expect(app()).not.toHaveTextContent("Suggested changes");
    expect(app()).toHaveTextContent("Not scored yet");
    expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();

    await advance(SESSION_MS);

    expectFinalState();
    expect(screen.getByRole("button", { name: "Pause" })).toBeDisabled();
  });

  it("stops on Pause and goes on from the same step on Play", async () => {
    jest.useFakeTimers();
    renderSample();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    await advance(5000);
    expect(shown(SAMPLE_MESSAGES[0].text)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    const paused = app().innerHTML;
    await advance(SESSION_MS);

    expect(app().innerHTML).toBe(paused);
    expect(app()).not.toHaveTextContent("Suggested changes");

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await advance(SESSION_MS);

    expectFinalState();
  });
});
