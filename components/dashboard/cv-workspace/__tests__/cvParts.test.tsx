import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import OutlineTab from "../OutlineTab";
import JobTab from "../JobTab";
import LineToolbar from "../LineToolbar";
import SuggestedChanges, { changeLabel } from "../SuggestedChanges";
import { diffContent, getAtPath, setAtPath } from "@/lib/cvDiff";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";

jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("cvDiff", () => {
  const before = { summary: "Old summary", experience: [{ position: "Dev", highlights: ["A", "B"] }] };
  const after = { summary: "New summary", experience: [{ position: "Dev", highlights: ["A", "B2"] }] };

  it("lists each changed field at its own path when no list changed length", () => {
    expect(diffContent(before, after)).toEqual([
      { path: "summary", before: "Old summary", after: "New summary" },
      { path: "experience.0.highlights.1", before: "B", after: "B2" },
    ]);
  });

  it("records a list whose length changed as one change for the whole list", () => {
    const appended = { ...before, experience: [{ position: "Dev", highlights: ["A", "B", "C"] }] };
    expect(diffContent(before, appended)).toEqual([
      { path: "experience.0.highlights", before: ["A", "B"], after: ["A", "B", "C"] },
    ]);

    const deleted = { ...before, experience: [{ position: "Dev", highlights: ["B"] }] };
    expect(diffContent(before, deleted)).toEqual([{ path: "experience.0.highlights", before: ["A", "B"], after: ["B"] }]);
  });

  it("reads and writes a dotted path without touching the source", () => {
    expect(getAtPath(after, "experience.0.highlights.1")).toBe("B2");
    const restored = setAtPath(after, "experience.0.highlights", ["A"]);
    expect(getAtPath(restored, "experience.0.highlights")).toEqual(["A"]);
    expect(after.experience[0].highlights).toEqual(["A", "B2"]);
  });
});

describe("cvSuggestionStore", () => {
  beforeEach(() => useCvSuggestionStore.setState({ byCv: {} }));
  const changes = () => useCvSuggestionStore.getState().byCv["cv-1"];

  it("keeps the first before when Curri changes a field twice, and drops it when changed back", () => {
    const { record } = useCvSuggestionStore.getState();
    record("cv-1", { summary: "A" }, { summary: "B" });
    record("cv-1", { summary: "B" }, { summary: "C" });
    expect(changes()).toEqual([{ path: "summary", before: "A", after: "C" }]);

    record("cv-1", { summary: "C" }, { summary: "A" });
    expect(changes()).toEqual([]);
  });

  it("appended bullets are one change, and undoing it puts the old list back", () => {
    const before = { skills: { items: ["TypeScript", "React"] } };
    const after = { skills: { items: ["TypeScript", "React", "Node", "SQL"] } };
    useCvSuggestionStore.getState().record("cv-1", before, after);

    expect(changes()).toEqual([{ path: "skills.items", before: ["TypeScript", "React"], after: after.skills.items }]);
    expect(setAtPath(after, changes()[0].path, changes()[0].before)).toEqual(before);
  });

  it("folds a rewritten bullet into a later change of its whole list, with the first before", () => {
    const { record } = useCvSuggestionStore.getState();
    record("cv-1", { list: ["A", "B"] }, { list: ["A", "B2"] });
    record("cv-1", { list: ["A", "B2"] }, { list: ["A", "B2", "C"] });
    expect(changes()).toEqual([{ path: "list", before: ["A", "B"], after: ["A", "B2", "C"] }]);

    // A rewrite inside the list's change updates that change.
    record("cv-1", { list: ["A", "B2", "C"] }, { list: ["A", "B2", "C2"] });
    expect(changes()).toEqual([{ path: "list", before: ["A", "B"], after: ["A", "B2", "C2"] }]);
  });

  it("drops a bullet's suggestion once a bullet inserted before it moves another line to its path", () => {
    const { record, prune } = useCvSuggestionStore.getState();
    record("cv-1", { list: ["A", "B"] }, { list: ["A", "B2"] });
    expect(changes()).toEqual([{ path: "list.1", before: "B", after: "B2" }]);

    // The user adds a bullet after "A": "list.1" is now the new, empty bullet.
    prune("cv-1", { list: ["A", "", "B2"] });
    expect(changes()).toEqual([]);
  });

  it("keeps the suggestions whose path still holds Curri's value and drops the deleted ones", () => {
    const { record, prune } = useCvSuggestionStore.getState();
    record("cv-1", { summary: "S", list: ["A", "B"] }, { summary: "S2", list: ["A2", "B"] });

    prune("cv-1", { summary: "S2", list: ["B"] });
    expect(changes()).toEqual([{ path: "summary", before: "S", after: "S2" }]);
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
    const { rerender } = renderUi(
      <LineToolbar top={100} left={10} isBullet={false} canDeleteEntry={false} onAction={onAction} />
    );
    const toolbar = screen.getByRole("toolbar", { name: "Line" });
    expect(within(toolbar).queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <LineToolbar top={100} left={10} isBullet canDeleteEntry={false} onAction={onAction} />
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
    fireEvent.click(screen.getByRole("button", { name: "Add bullet" }));
    expect(onAction.mock.calls).toEqual([["delete"], ["rewrite"], ["bullet"]]);
  });

  it("deletes a whole entry after an inline confirm, and Keep or Escape puts the focus back", () => {
    const onAction = jest.fn();
    renderUi(<LineToolbar top={100} left={10} isBullet={false} canDeleteEntry onAction={onAction} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete entry" }));
    const confirm = screen.getByRole("group", { name: "Delete this entry?" });
    expect(within(confirm).getByRole("button", { name: "Keep" })).toHaveFocus();

    fireEvent.keyDown(confirm, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Delete this entry?" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete entry" })).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete entry" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onAction).toHaveBeenCalledWith("deleteEntry");
  });

  it("closes with Escape", () => {
    const onAction = jest.fn();
    renderUi(<LineToolbar top={100} left={10} isBullet={false} canDeleteEntry={false} onAction={onAction} />);

    fireEvent.keyDown(screen.getByRole("button", { name: "Done" }), { key: "Escape" });
    expect(onAction).toHaveBeenCalledWith("done");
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
    expect(screen.getByRole("button", { name: "Undo" })).toHaveAccessibleDescription("Work Experience 1 · highlights 3");
  });

  it("labels a top-level field by its section", () => {
    expect(changeLabel("summary")).toBe("Professional Summary");
  });
});
