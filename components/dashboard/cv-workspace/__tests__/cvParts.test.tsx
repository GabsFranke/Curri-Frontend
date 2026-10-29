import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import OutlineTab from "../OutlineTab";
import JobTab from "../JobTab";
import LineToolbar from "../LineToolbar";
import SuggestedChanges, { changeLabel } from "../SuggestedChanges";
import { diffContent, getAtPath, setAtPath } from "../cvDiff";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";

jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("cvDiff", () => {
  const before = { summary: "Old summary", experience: [{ position: "Dev", highlights: ["A", "B"] }] };
  const after = { summary: "New summary", experience: [{ position: "Dev", highlights: ["A", "B2", "C"] }] };

  it("lists each changed field at its own path", () => {
    expect(diffContent(before, after)).toEqual([
      { path: "summary", before: "Old summary", after: "New summary" },
      { path: "experience.0.highlights.1", before: "B", after: "B2" },
      { path: "experience.0.highlights.2", before: undefined, after: "C" },
    ]);
  });

  it("reads and writes a dotted path without touching the source", () => {
    expect(getAtPath(after, "experience.0.highlights.2")).toBe("C");
    const restored = setAtPath(after, "experience.0.highlights.2", undefined);
    expect(getAtPath(restored, "experience.0.highlights")).toEqual(["A", "B2"]);
    expect(after.experience[0].highlights).toHaveLength(3);
  });
});

describe("cvSuggestionStore", () => {
  beforeEach(() => useCvSuggestionStore.setState({ byCv: {} }));

  it("keeps the first before when Curri changes a field twice, and drops it when changed back", () => {
    const { record } = useCvSuggestionStore.getState();
    record("cv-1", { summary: "A" }, { summary: "B" });
    record("cv-1", { summary: "B" }, { summary: "C" });
    expect(useCvSuggestionStore.getState().byCv["cv-1"]).toEqual([{ path: "summary", before: "A", after: "C" }]);

    record("cv-1", { summary: "C" }, { summary: "A" });
    expect(useCvSuggestionStore.getState().byCv["cv-1"]).toEqual([]);
  });
});

describe("OutlineTab", () => {
  it("hides a section with its switch and keeps required sections on", () => {
    const onChange = jest.fn();
    renderUi(<OutlineTab visibility={{ summary: true }} content={{ experience: [{}, {}] }} onChange={onChange} />);

    fireEvent.click(screen.getByRole("switch", { name: "Show Professional Summary" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ summary: false, experience: true }));
    expect(screen.getByRole("switch", { name: "Work Experience is always shown" })).toBeDisabled();
  });
});

describe("JobTab", () => {
  it("shows the job stored on the CV with a link to the posting", () => {
    renderUi(
      <JobTab
        cv={{
          job_title: "Frontend Engineer",
          company_name: "Acme",
          job_description: "Build the web app.",
          job_post_url: "https://example.com/job",
        }}
      />
    );

    expect(screen.getByRole("heading", { name: "Frontend Engineer" })).toBeInTheDocument();
    expect(screen.getByText("Acme")).toBeInTheDocument();
    expect(screen.getByText("Build the web app.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View the full posting/ })).toHaveAttribute("href", "https://example.com/job");
  });

  it("points a CV without a job to Jobs", () => {
    renderUi(<JobTab cv={{}} />);

    expect(screen.getByText("This CV is not tied to a job")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pick from Jobs" })).toHaveAttribute("href", "/dashboard/jobs-for-you");
  });
});

describe("LineToolbar", () => {
  it("offers bullet actions only on a bullet and keeps the focus on mousedown", () => {
    const onAction = jest.fn();
    const { rerender } = renderUi(<LineToolbar top={100} left={10} isBullet={false} onAction={onAction} />);
    const toolbar = screen.getByRole("toolbar", { name: "Line" });
    expect(within(toolbar).queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <LineToolbar top={100} left={10} isBullet onAction={onAction} />
      </ThemeProvider>
    );
    const del = screen.getByRole("button", { name: "Delete" });
    const mouseDown = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    act(() => {
      del.dispatchEvent(mouseDown);
    });
    expect(mouseDown.defaultPrevented).toBe(true);

    fireEvent.click(del);
    fireEvent.click(screen.getByRole("button", { name: "Rewrite with Curri" }));
    expect(onAction.mock.calls).toEqual([["delete"], ["rewrite"]]);
  });
});

describe("SuggestedChanges", () => {
  it("names where each change is and accepts or undoes it", () => {
    const onAccept = jest.fn();
    const onUndo = jest.fn();
    renderUi(
      <SuggestedChanges
        changes={[{ path: "experience.0.highlights.2", before: "Did things", after: "Cut load time by 40%" }]}
        onAccept={onAccept}
        onUndo={onUndo}
        onAcceptAll={jest.fn()}
      />
    );

    expect(screen.getByText("Work Experience 1 · highlights 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onAccept).toHaveBeenCalledWith("experience.0.highlights.2");
    expect(onUndo).toHaveBeenCalledWith("experience.0.highlights.2");
  });

  it("labels a top-level field by its section", () => {
    expect(changeLabel("summary")).toBe("Professional Summary");
  });
});
