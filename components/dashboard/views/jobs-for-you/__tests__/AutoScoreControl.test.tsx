import React, { useState } from "react";
import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type { PutScoreSettingsRequest, ScoreSettings } from "@/types/jobs.types";
import AutoScoreControl, {
  AUTO_SCORE_HELP,
  AUTO_SCORE_TOGGLE_FAILED,
  LIMIT_SAVE_DEBOUNCE_MS,
  TOGGLE_SAVE_DEBOUNCE_MS,
  describeAutoScoreToggle,
  formatLimitDollars,
  parseLimitDollars,
} from "../components/AutoScoreControl";
import { SCORE_SETTINGS_CHECK, useScoreSettings } from "../hooks/useScoreSettings";

jest.mock("@/lib/api/jobs");

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const makeSettings = (overrides: Partial<ScoreSettings> = {}): ScoreSettings => ({
  autoScore: true,
  limitCents: 100,
  minLimitCents: 10,
  maxLimitCents: 500,
  maxJobsPerSearch: 200,
  updatedAt: "2026-10-09T10:00:00.000Z",
  ...overrides,
});

/**
 * The control with settings that follow its saves, like the view's hook: a
 * change shows at once, and a failed one goes back.
 */
function Harness({
  initial = makeSettings(),
  onSave,
  locale,
}: {
  initial?: ScoreSettings;
  onSave: (patch: PutScoreSettingsRequest, options?: { failureMessage?: string }) => Promise<unknown>;
  locale?: string;
}) {
  const [settings, setSettings] = useState(initial);
  return (
    <AutoScoreControl
      settings={settings}
      locale={locale}
      onSave={(patch, options) => {
        const before = settings;
        setSettings((current) => ({ ...current, ...patch }));
        return (options ? onSave(patch, options) : onSave(patch)).catch((err: unknown) => {
          setSettings(before);
          throw err;
        });
      }}
    />
  );
}

/** The control on the real hook, with the line under the bar, as the view puts them together. */
function Wired({ control = true }: { control?: boolean }) {
  const settings = useScoreSettings();
  return (
    <>
      {control && (
        <AutoScoreControl
          settings={settings.settings}
          loadError={settings.error}
          onSave={settings.save}
          onClearError={settings.clearBarError}
        />
      )}
      <p data-testid="bar-error">{settings.barError}</p>
    </>
  );
}

/** The page (and its settings) stay; `hideControl` takes only the control away. */
const renderWired = () => {
  const cache = new Map();
  const tree = (control: boolean) => (
    <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>
      <Wired control={control} />
    </SWRConfig>
  );
  const view = render(tree(true));
  return { ...view, hideControl: () => view.rerender(tree(false)) };
};

/** A PUT that answers when the test says so. */
function deferredPuts() {
  const answers: Array<{ resolve: (settings: ScoreSettings) => void; reject: (error: unknown) => void }> = [];
  api.putScoreSettings.mockImplementation(
    () =>
      new Promise((resolve, reject) =>
        answers.push({ resolve: (settings) => resolve({ ...settings, cancelledRunIds: [] }), reject })
      )
  );
  return answers;
}

const pause = async (ms = TOGGLE_SAVE_DEBOUNCE_MS) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
};

const toggleButton = () => screen.getByRole("button", { name: "Auto-score" });

const openPopover = () => {
  fireEvent.click(screen.getByRole("button", { name: "Auto-score options" }));
  return screen.getByRole("dialog", { name: "Auto-score" });
};

beforeEach(() => jest.clearAllMocks());

afterEach(() => jest.useRealTimers());

describe("auto-score helpers", () => {
  it("says what the toggle does, with the limit", () => {
    expect(describeAutoScoreToggle(makeSettings())).toBe(
      "Auto-score is on: after each search, new jobs that pass your filters are scored, up to $1.00 per search. Click to turn it off."
    );
    expect(describeAutoScoreToggle(makeSettings({ autoScore: false, limitCents: 250 }))).toBe(
      "Auto-score is off. Click to score new jobs after each search, up to $2.50 per search."
    );
  });

  it.each<[string, number | null | undefined]>([
    ["1", 100],
    ["1.5", 150],
    ["1,50", 150],
    ["0.10", 10],
    [",5", 50],
    ["$2.00", 200],
    ["USD 2", 200],
    ["2 USD", 200],
    [" 4,99 ", 499],
    ["", undefined],
    ["   ", undefined],
    ["1.555", null],
    ["1.000,00", null],
    ["abc", null],
    ["1.", null],
    ["$", null],
    ["-1", null],
  ])("reads %j as %p cents", (text, cents) => {
    expect(parseLimitDollars(text)).toBe(cents);
  });

  it("formats a limit with two decimals in the locale", () => {
    expect(formatLimitDollars(150, "en-US")).toBe("1.50");
    expect(formatLimitDollars(150, "es-AR")).toBe("1,50");
    expect(formatLimitDollars(500, "de-DE")).toBe("5,00");
  });
});

describe("AutoScoreControl: the toggle", () => {
  it("waits, disabled and the same size, while the settings load, with no state to tell", () => {
    render(<AutoScoreControl settings={undefined} onSave={jest.fn()} />);
    expect(toggleButton()).toBeDisabled();
    expect(toggleButton()).toHaveTextContent("Auto-score");
    expect(toggleButton()).not.toHaveAttribute("aria-pressed");
    expect(screen.getByRole("button", { name: "Auto-score options" })).toBeDisabled();
  });

  it("shows a click at once and saves it after a pause, with the toggle's own failure line", async () => {
    jest.useFakeTimers();
    const onSave = jest.fn(() => Promise.resolve());
    render(<Harness onSave={onSave} />);
    expect(toggleButton()).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(toggleButton());
    expect(toggleButton()).toHaveAttribute("aria-pressed", "false");
    // No menu for that, and nothing sent yet.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await pause(TOGGLE_SAVE_DEBOUNCE_MS - 1);
    expect(onSave).not.toHaveBeenCalled();
    await pause(1);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ autoScore: false }, { failureMessage: AUTO_SCORE_TOGGLE_FAILED });
    expect(toggleButton()).toHaveAttribute("aria-pressed", "false");
    expect(AUTO_SCORE_TOGGLE_FAILED).toBe("Could not change auto-score. Please try again.");
  });

  it("says what it does and its limit in its tooltip", async () => {
    render(<Harness onSave={jest.fn(() => Promise.resolve())} initial={makeSettings({ autoScore: false })} />);
    fireEvent.mouseOver(toggleButton());
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Auto-score is off. Click to score new jobs after each search, up to $1.00 per search."
    );
    expect(toggleButton()).toHaveAccessibleName("Auto-score");
  });

  it("goes back after a failed toggle, never with an alert of its own", async () => {
    jest.useFakeTimers();
    const onSave = jest.fn(() => Promise.reject(apiError(500, "Internal server error")));
    render(<Harness onSave={onSave} />);

    fireEvent.click(toggleButton());
    await pause();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(toggleButton()).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("AutoScoreControl on the real settings hook", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    api.getScoreSettings.mockResolvedValue(makeSettings());
  });

  const loaded = async () => {
    renderWired();
    await waitFor(() => expect(toggleButton()).toHaveAttribute("aria-pressed", "true"));
  };

  it("sends nothing for a double click, one save after the pause for a click, and one false for three clicks", async () => {
    const answers = deferredPuts();
    await loaded();

    // A double click (or a stray tap and its undo): nothing is sent, so no waiting run is cancelled.
    fireEvent.click(toggleButton());
    fireEvent.click(toggleButton());
    await pause(TOGGLE_SAVE_DEBOUNCE_MS * 3);
    expect(api.putScoreSettings).not.toHaveBeenCalled();
    expect(toggleButton()).toHaveAttribute("aria-pressed", "true");

    // One click: one save, after the pause.
    fireEvent.click(toggleButton());
    await pause(TOGGLE_SAVE_DEBOUNCE_MS - 1);
    expect(api.putScoreSettings).not.toHaveBeenCalled();
    await pause(1);
    expect(api.putScoreSettings).toHaveBeenCalledTimes(1);
    expect(api.putScoreSettings).toHaveBeenLastCalledWith({ autoScore: false });
    await act(async () => answers[0].resolve(makeSettings({ autoScore: false })));
    expect(toggleButton()).toHaveAttribute("aria-pressed", "false");

    // Three clicks from off: on, off, on; then three from on: one false, nothing else.
    fireEvent.click(toggleButton());
    fireEvent.click(toggleButton());
    fireEvent.click(toggleButton());
    await pause();
    expect(api.putScoreSettings).toHaveBeenCalledTimes(2);
    expect(api.putScoreSettings).toHaveBeenLastCalledWith({ autoScore: true });
    await act(async () => answers[1].resolve(makeSettings({ autoScore: true })));
    fireEvent.click(toggleButton());
    fireEvent.click(toggleButton());
    fireEvent.click(toggleButton());
    await pause(TOGGLE_SAVE_DEBOUNCE_MS * 3);
    expect(api.putScoreSettings).toHaveBeenCalledTimes(3);
    expect(api.putScoreSettings).toHaveBeenLastCalledWith({ autoScore: false });
  });

  it("still saves a click when the control goes away, or the options open, inside the pause", async () => {
    const answers = deferredPuts();
    const { hideControl } = renderWired();
    await waitFor(() => expect(toggleButton()).toHaveAttribute("aria-pressed", "true"));

    fireEvent.click(toggleButton());
    fireEvent.click(screen.getByRole("button", { name: "Auto-score options" }));
    await pause(0);
    expect(api.putScoreSettings).toHaveBeenCalledWith({ autoScore: false });
    const popover = screen.getByRole("dialog", { name: "Auto-score" });
    await waitFor(() =>
      expect(within(popover).getByRole("switch", { name: "Score new jobs automatically" })).not.toBeChecked()
    );
    fireEvent.click(within(popover).getByRole("button", { name: "Done" }));
    await pause();
    await act(async () => answers[0].resolve(makeSettings({ autoScore: false })));
    expect(toggleButton()).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggleButton());
    hideControl();
    await waitFor(() => expect(api.putScoreSettings).toHaveBeenCalledTimes(2));
    expect(api.putScoreSettings).toHaveBeenLastCalledWith({ autoScore: true });
  });

  it("says a failed toggle under the bar, and clears it on the next click, on the options opening and on a later save", async () => {
    const answers = deferredPuts();
    await loaded();
    const line = screen.getByTestId("bar-error");

    fireEvent.click(toggleButton());
    await pause();
    await act(async () => answers[0].reject(apiError(500, "boom")));
    expect(line).toHaveTextContent(/^Could not change auto-score\. Please try again\.$/);
    expect(toggleButton()).toHaveAttribute("aria-pressed", "true");

    // The next click.
    fireEvent.click(toggleButton());
    expect(line).toBeEmptyDOMElement();
    await pause();
    await act(async () => answers[1].reject(apiError(500, "boom")));
    expect(line).not.toBeEmptyDOMElement();

    // The options opening.
    fireEvent.click(screen.getByRole("button", { name: "Auto-score options" }));
    expect(line).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await pause();

    // A later save that goes through: a click saved as the options open fails, then the switch saves.
    fireEvent.click(toggleButton());
    fireEvent.click(screen.getByRole("button", { name: "Auto-score options" }));
    await pause(0);
    expect(api.putScoreSettings).toHaveBeenCalledTimes(3);
    await act(async () => answers[2].reject(apiError(500, "boom")));
    expect(line).toHaveTextContent("Could not change auto-score. Please try again.");
    const toggleSwitch = screen.getByRole("switch", { name: "Score new jobs automatically" });
    await waitFor(() => expect(toggleSwitch).toBeChecked());
    fireEvent.click(toggleSwitch);
    await pause(0);
    await act(async () => answers[3].resolve(makeSettings({ autoScore: false })));
    expect(line).toBeEmptyDOMElement();
  });

  it("never lets an old failure set the line again after a newer click", async () => {
    const answers = deferredPuts();
    await loaded();
    const line = screen.getByTestId("bar-error");

    fireEvent.click(toggleButton());
    await pause();
    expect(api.putScoreSettings).toHaveBeenCalledTimes(1);
    // Clicked again while that save is on its way, then it fails.
    fireEvent.click(toggleButton());
    await act(async () => answers[0].reject(apiError(500, "boom")));
    expect(line).toBeEmptyDOMElement();
    await pause(TOGGLE_SAVE_DEBOUNCE_MS * 3);
    // Back to on, as saved: nothing more to send, and nothing to say.
    expect(api.putScoreSettings).toHaveBeenCalledTimes(1);
    expect(toggleButton()).toHaveAttribute("aria-pressed", "true");
    expect(line).toBeEmptyDOMElement();
  });

  it("shows the last saved state when the toggle's save fails and the read after it fails too", async () => {
    await loaded();
    api.putScoreSettings.mockRejectedValue(apiError(500, "boom"));
    api.getScoreSettings.mockRejectedValue(apiError(503, "Network Error: No response received"));

    fireEvent.click(toggleButton());
    expect(toggleButton()).toHaveAttribute("aria-pressed", "false");
    await pause();
    await waitFor(() => expect(api.getScoreSettings).toHaveBeenCalledTimes(2));
    await pause(0);
    expect(toggleButton()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("bar-error")).toHaveTextContent("Could not change auto-score. Please try again.");
  });
});

describe("AutoScoreControl: the options menu", () => {
  it("opens from the caret next to the toggle, anchored to the control, with the switch, the limit and what auto-score does", () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<Harness onSave={onSave} />);

    const caret = screen.getByRole("button", { name: "Auto-score options" });
    expect(caret).toHaveAttribute("aria-haspopup", "dialog");
    expect(caret).toHaveAttribute("aria-expanded", "false");
    // The toggle and the caret are one segment: the menu is placed against it.
    const segment = toggleButton().parentElement as HTMLElement;
    expect(segment).toContainElement(caret);
    const measured = jest.spyOn(segment, "getBoundingClientRect");
    const popover = openPopover();
    expect(measured).toHaveBeenCalled();
    expect(caret).toHaveAttribute("aria-expanded", "true");
    expect(within(popover).getByRole("switch", { name: "Score new jobs automatically" })).toBeChecked();
    expect(within(popover).getByRole("textbox", { name: "Limit per search" })).toHaveValue("1.00");
    expect(within(popover).getByText("From $0.10 to $5.00.")).toBeInTheDocument();
    expect(within(popover).getByText(AUTO_SCORE_HELP)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves the switch at once, the toggle follows, and Done gives the caret its focus back", async () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<Harness onSave={onSave} />);
    const popover = openPopover();

    fireEvent.click(within(popover).getByRole("switch", { name: "Score new jobs automatically" }));
    expect(onSave).toHaveBeenCalledWith({ autoScore: false });
    fireEvent.click(within(popover).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Auto-score options" })).toHaveFocus();
    expect(toggleButton()).toHaveAttribute("aria-pressed", "false");
  });

  it("saves a typed limit after a pause, formatted once the field is left", async () => {
    jest.useFakeTimers();
    const onSave = jest.fn(() => Promise.resolve());
    render(<Harness onSave={onSave} />);
    const popover = openPopover();
    const field = within(popover).getByRole("textbox", { name: "Limit per search" });

    fireEvent.change(field, { target: { value: "2" } });
    fireEvent.change(field, { target: { value: "2.5" } });
    act(() => jest.advanceTimersByTime(LIMIT_SAVE_DEBOUNCE_MS - 1));
    expect(onSave).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ limitCents: 250 });
    // Still typed as it was, never reformatted under the cursor.
    expect(field).toHaveValue("2.5");

    fireEvent.blur(field);
    expect(field).toHaveValue("2.50");
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("reads the limit in the user's locale and saves it on Enter", () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<Harness onSave={onSave} locale="es-AR" />);
    const popover = openPopover();
    const field = within(popover).getByRole("textbox", { name: "Limit per search" });
    expect(field).toHaveValue("1,00");

    fireEvent.change(field, { target: { value: "0,75" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onSave).toHaveBeenCalledWith({ limitCents: 75 });
    expect(field).toHaveValue("0,75");
  });

  it.each(["0.05", "5.01", "ten"])("explains a limit it cannot use (%s) and saves nothing", (typed) => {
    jest.useFakeTimers();
    const onSave = jest.fn(() => Promise.resolve());
    render(<Harness onSave={onSave} />);
    const popover = openPopover();
    const field = within(popover).getByRole("textbox", { name: "Limit per search" });

    fireEvent.change(field, { target: { value: typed } });
    act(() => jest.advanceTimersByTime(LIMIT_SAVE_DEBOUNCE_MS));
    // No error while the user may still be typing.
    expect(within(popover).queryByText("Type an amount from $0.10 to $5.00.")).not.toBeInTheDocument();
    fireEvent.blur(field);
    expect(within(popover).getByText("Type an amount from $0.10 to $5.00.")).toBeInTheDocument();
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("keeps a valid typed limit when the menu closes and drops an invalid one", async () => {
    const onSave = jest.fn(() => Promise.resolve());
    render(<Harness onSave={onSave} />);
    let popover = openPopover();
    fireEvent.change(within(popover).getByRole("textbox", { name: "Limit per search" }), { target: { value: "3" } });
    fireEvent.keyDown(popover, { key: "Escape" });
    expect(onSave).toHaveBeenCalledWith({ limitCents: 300 });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    popover = openPopover();
    const field = within(popover).getByRole("textbox", { name: "Limit per search" });
    expect(field).toHaveValue("3.00");
    fireEvent.change(field, { target: { value: "9" } });
    fireEvent.click(within(popover).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(onSave).toHaveBeenCalledTimes(1);

    popover = openPopover();
    expect(within(popover).getByRole("textbox", { name: "Limit per search" })).toHaveValue("3.00");
    expect(within(popover).queryByText("Type an amount from $0.10 to $5.00.")).not.toBeInTheDocument();
  });

  it("shows a failed save of the menu in the menu, never the server's text", async () => {
    const onSave = jest.fn(() => Promise.reject(apiError(500, "Internal server error")));
    render(<Harness onSave={onSave} />);
    const popover = openPopover();

    fireEvent.click(within(popover).getByRole("switch", { name: "Score new jobs automatically" }));
    expect(await within(popover).findByRole("alert")).toHaveTextContent(
      "Could not save your auto-score settings. Please try again."
    );
    expect(within(popover).queryByText(/Internal server error/)).not.toBeInTheDocument();
  });

  it("keeps the toggle disabled when the settings could not load, and offers a retry in the menu", () => {
    const onRetryLoad = jest.fn();
    render(
      <AutoScoreControl settings={undefined} loadError={apiError(500, "boom")} onRetryLoad={onRetryLoad} onSave={jest.fn()} />
    );
    expect(toggleButton()).toBeDisabled();
    const popover = openPopover();
    expect(within(popover).getByText("Could not load your auto-score settings.")).toBeInTheDocument();
    expect(within(popover).queryByRole("switch")).not.toBeInTheDocument();
    fireEvent.click(within(popover).getByRole("button", { name: "Try again" }));
    expect(onRetryLoad).toHaveBeenCalledTimes(1);
  });

  it("opens from outside when controlled (Change)", () => {
    const onOpenChange = jest.fn();
    const { rerender } = render(
      <AutoScoreControl settings={makeSettings()} onSave={jest.fn()} open={false} onOpenChange={onOpenChange} />
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    rerender(<AutoScoreControl settings={makeSettings()} onSave={jest.fn()} open onOpenChange={onOpenChange} />);
    expect(screen.getByRole("dialog", { name: "Auto-score" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("AutoScoreControl: focus, locale and unmount", () => {
  it("saves a valid typed limit when it goes away inside the pause", () => {
    jest.useFakeTimers();
    const onSave = jest.fn(() => Promise.resolve());
    const { unmount } = render(<Harness onSave={onSave} />);
    const popover = openPopover();
    fireEvent.change(within(popover).getByRole("textbox", { name: "Limit per search" }), { target: { value: "2.5" } });

    unmount();
    expect(onSave).toHaveBeenCalledWith({ limitCents: 250 });
    act(() => jest.advanceTimersByTime(LIMIT_SAVE_DEBOUNCE_MS));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("drops an invalid typed limit when it goes away", () => {
    jest.useFakeTimers();
    const onSave = jest.fn(() => Promise.resolve());
    const { unmount } = render(<Harness onSave={onSave} />);
    const popover = openPopover();
    fireEvent.change(within(popover).getByRole("textbox", { name: "Limit per search" }), { target: { value: "9" } });
    unmount();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("writes the bounds the way the field reads in the user's locale", () => {
    render(<Harness onSave={jest.fn(() => Promise.resolve())} locale="es-AR" />);
    const popover = openPopover();
    expect(within(popover).getByText("From $0,10 to $5,00.")).toBeInTheDocument();
    const field = within(popover).getByRole("textbox", { name: "Limit per search" });
    fireEvent.change(field, { target: { value: "9" } });
    fireEvent.blur(field);
    expect(within(popover).getByText("Type an amount from $0,10 to $5,00.")).toBeInTheDocument();
  });

  it("opens next to the control when a Change elsewhere opens it, and gives that Change the focus back", async () => {
    function Opened() {
      const [open, setOpen] = useState(false);
      const [opener, setOpener] = useState<HTMLElement | null>(null);
      return (
        <>
          <AutoScoreControl
            settings={makeSettings()}
            onSave={() => Promise.resolve()}
            open={open}
            onOpenChange={(next) => {
              setOpen(next);
              if (!next) setOpener(null);
            }}
            opener={opener}
          />
          <button
            type="button"
            onClick={(event) => {
              setOpener(event.currentTarget);
              setOpen(true);
            }}
          >
            Change
          </button>
        </>
      );
    }
    render(<Opened />);
    const change = screen.getByRole("button", { name: "Change" });
    const segment = toggleButton().parentElement as HTMLElement;
    const measured = jest.spyOn(segment, "getBoundingClientRect");
    const changeMeasured = jest.spyOn(change, "getBoundingClientRect");
    change.focus();
    fireEvent.click(change);
    const popover = await screen.findByRole("dialog", { name: "Auto-score" });
    expect(measured).toHaveBeenCalled();
    expect(changeMeasured).not.toHaveBeenCalled();
    fireEvent.click(within(popover).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(change).toHaveFocus();
  });
});

describe("useScoreSettings", () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
  );

  it("shows a change at once and keeps the server's answer", async () => {
    api.getScoreSettings.mockResolvedValue(makeSettings({ updatedAt: null }));
    api.putScoreSettings.mockResolvedValue({
      ...makeSettings({ autoScore: false, updatedAt: "2026-10-10T10:00:00.000Z" }),
      cancelledRunIds: ["match-9"],
    });
    const { result } = renderHook(() => useScoreSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings?.updatedAt).toBeNull());

    let saved: Awaited<ReturnType<typeof result.current.save>> | undefined;
    await act(async () => {
      saved = await result.current.save({ autoScore: false });
    });
    expect(api.putScoreSettings).toHaveBeenCalledWith({ autoScore: false });
    expect(saved?.cancelledRunIds).toEqual(["match-9"]);
    expect(result.current.settings).toEqual(makeSettings({ autoScore: false, updatedAt: "2026-10-10T10:00:00.000Z" }));
  });

  it("reads the settings again after a failed save and rejects", async () => {
    api.getScoreSettings.mockResolvedValue(makeSettings());
    api.putScoreSettings.mockRejectedValue(apiError(500, "boom"));
    const { result } = renderHook(() => useScoreSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings).toBeDefined());

    await act(async () => {
      await expect(result.current.save({ limitCents: 300 })).rejects.toThrow("request failed");
    });
    expect(api.getScoreSettings).toHaveBeenCalledTimes(2);
    expect(result.current.settings?.limitCents).toBe(100);
  });

  it("sends one save at a time, in order, and keeps the latest answer", async () => {
    api.getScoreSettings.mockResolvedValue(makeSettings());
    let finishFirst: (value: Awaited<ReturnType<typeof api.putScoreSettings>>) => void = () => undefined;
    api.putScoreSettings
      .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce({ ...makeSettings({ limitCents: 300 }), cancelledRunIds: [] });
    const { result } = renderHook(() => useScoreSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings).toBeDefined());

    let first: Promise<unknown> = Promise.resolve();
    let second: Promise<unknown> = Promise.resolve();
    await act(async () => {
      first = result.current.save({ limitCents: 200 });
      second = result.current.save({ autoScore: false });
    });
    // Both show at once; the second PUT waits for the first.
    expect(result.current.settings).toMatchObject({ limitCents: 200, autoScore: false });
    expect(api.putScoreSettings).toHaveBeenCalledTimes(1);
    expect(api.putScoreSettings).toHaveBeenCalledWith({ limitCents: 200 });

    await act(async () => {
      finishFirst({ ...makeSettings({ limitCents: 200 }), cancelledRunIds: [] });
      await first;
      await second;
    });
    expect(api.putScoreSettings).toHaveBeenCalledTimes(2);
    expect(api.putScoreSettings).toHaveBeenLastCalledWith({ autoScore: false });
    expect(result.current.settings?.limitCents).toBe(300);
    expect(api.getScoreSettings).toHaveBeenCalledTimes(1);
  });

  it("rejects only the latest save, and reads the settings again once after a failure among them", async () => {
    api.getScoreSettings.mockResolvedValue(makeSettings());
    api.putScoreSettings
      .mockRejectedValueOnce(apiError(500, "boom"))
      .mockResolvedValueOnce({ ...makeSettings({ autoScore: false }), cancelledRunIds: [] });
    const { result } = renderHook(() => useScoreSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings).toBeDefined());

    let first: Promise<unknown> = Promise.resolve();
    let second: Promise<unknown> = Promise.resolve();
    await act(async () => {
      first = result.current.save({ limitCents: 200 });
      second = result.current.save({ autoScore: false });
      await expect(first).resolves.toBeNull();
      await expect(second).resolves.toMatchObject({ autoScore: false });
    });
    // One read when the page opened, one after the chain with a failure ended.
    expect(api.getScoreSettings).toHaveBeenCalledTimes(2);
  });

  it("goes back to the server's last answer when the latest save fails, even if the read after it fails", async () => {
    api.getScoreSettings.mockResolvedValueOnce(makeSettings()).mockRejectedValue(apiError(500, "boom"));
    api.putScoreSettings
      .mockResolvedValueOnce({ ...makeSettings({ limitCents: 300 }), cancelledRunIds: [] })
      .mockRejectedValueOnce(apiError(500, "boom"));
    const { result } = renderHook(() => useScoreSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings).toBeDefined());

    await act(async () => {
      await result.current.save({ limitCents: 300 });
      await expect(result.current.save({ autoScore: false })).rejects.toThrow("request failed");
    });
    expect(api.getScoreSettings).toHaveBeenCalledTimes(2);
    // The last answer was the first save's.
    expect(result.current.settings).toEqual(makeSettings({ limitCents: 300 }));
  });

  it("says once under the bar that an overtaken save failed, unless the latest save said its own", async () => {
    api.getScoreSettings.mockResolvedValue(makeSettings());
    api.putScoreSettings
      .mockRejectedValueOnce(apiError(500, "boom"))
      .mockResolvedValueOnce({ ...makeSettings({ autoScore: false }), cancelledRunIds: [] });
    const { result } = renderHook(() => useScoreSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings).toBeDefined());

    await act(async () => {
      const first = result.current.save({ limitCents: 200 });
      const second = result.current.save({ autoScore: false });
      await Promise.allSettled([first, second]);
    });
    expect(result.current.barError).toBe(SCORE_SETTINGS_CHECK);
    expect(SCORE_SETTINGS_CHECK).toBe("Could not save your auto-score settings. Please check them and try again.");

    // Both fail: the latest says its own failure, nothing more.
    api.putScoreSettings.mockRejectedValue(apiError(500, "boom"));
    await act(async () => {
      result.current.clearBarError();
      const first = result.current.save({ limitCents: 200 });
      const second = result.current.save({ autoScore: true }, { failureMessage: "Could not change auto-score. Please try again." });
      await Promise.allSettled([first, second]);
    });
    expect(result.current.barError).toBe("Could not change auto-score. Please try again.");
  });

  it("keeps its count of saves right when the change cannot even be shown, so later failures still read again", async () => {
    api.getScoreSettings.mockResolvedValue(makeSettings());
    api.putScoreSettings.mockRejectedValue(apiError(503, "Network Error: No response received"));
    const { result } = renderHook(() => useScoreSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings).toBeDefined());

    // A patch that throws while it is shown: nothing is sent, and the count goes back down.
    const broken = Object.defineProperty({}, "limitCents", {
      enumerable: true,
      get: () => {
        throw new Error("unreadable");
      },
    }) as PutScoreSettingsRequest;
    await act(async () => {
      await expect(result.current.save(broken)).rejects.toThrow("unreadable");
    });
    expect(api.putScoreSettings).not.toHaveBeenCalled();
    expect(api.getScoreSettings).toHaveBeenCalledTimes(2);

    // A save that times out (an unknown outcome) still ends the chain with a read.
    await act(async () => {
      await expect(result.current.save({ autoScore: false })).rejects.toMatchObject({ statusCode: 503 });
    });
    expect(api.getScoreSettings).toHaveBeenCalledTimes(3);
  });
});
