import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import JobTab from "../JobTab";
import LineToolbar from "../LineToolbar";
import { getAtPath, hasText, rewrittenLines, setAtPath } from "@/lib/cvDiff";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useChatStore, type SessionState } from "@/store/chatStore";
import type { FeedItem } from "@/types/jobs.types";

jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

let mockPosting: FeedItem | null = null;
let mockPostingError: unknown = null;
const mockRefreshPosting = jest.fn();
jest.mock("@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail", () => ({
  usePostingDetail: (postingId: string | null) => ({
    item: postingId ? mockPosting : null,
    error: postingId ? mockPostingError : null,
    notFound: false,
    refresh: mockRefreshPosting,
  }),
}));

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

/** A CV's content as the server keeps it: entries with ids, bullets without. */
const BEFORE = {
  about_me: { full_name: "Maya Patel", email: "" },
  summary: "Frontend developer with 1.5 years of React.",
  experience: [
    {
      id: "exp-a",
      job_title: "Junior Developer",
      description: "Built client sites",
      highlights: ["Built dashboards", "Led the migration"],
    },
    { id: "exp-b", job_title: "Intern", description: "", highlights: [] as string[] },
  ],
};

describe("rewrittenLines", () => {
  it("records a rewrite of a line that had text, at its own path", () => {
    const after = { ...BEFORE, summary: "Frontend developer building accessible React apps." };

    expect(rewrittenLines(BEFORE, after)).toEqual([
      {
        path: "summary",
        before: "Frontend developer with 1.5 years of React.",
        after: "Frontend developer building accessible React apps.",
      },
    ]);
  });

  it("skips fields that were empty, id keys and new entries", () => {
    const after = {
      ...BEFORE,
      about_me: { full_name: "Maya Patel", email: "maya@example.com" },
      experience: [
        { ...BEFORE.experience[0], id: "exp-a" },
        { ...BEFORE.experience[1], description: "Built an internal tool" },
        { id: "exp-new", job_title: "Freelancer", description: "Sites for local shops", highlights: [] },
      ],
    };
    const regeneratedIds = { ...BEFORE, experience: BEFORE.experience.map((item, index) => ({ ...item, id: `new-${index}` })) };

    expect(rewrittenLines(BEFORE, after)).toEqual([]);
    expect(rewrittenLines(BEFORE, regeneratedIds)).toEqual([]);
  });

  it("matches entries by id, so a moved entry's rewrite is named at its new place", () => {
    const after = {
      ...BEFORE,
      experience: [
        { id: "exp-new", job_title: "Freelancer", description: "Sites for local shops", highlights: [] },
        { ...BEFORE.experience[0], highlights: ["Built five dashboards", "Led the migration"] },
        BEFORE.experience[1],
      ],
    };

    expect(rewrittenLines(BEFORE, after)).toEqual([
      { path: "experience.1.highlights.0", before: "Built dashboards", after: "Built five dashboards" },
    ]);
  });

  it("matches bullets by position only while the list keeps its length", () => {
    const rewritten = { ...BEFORE, experience: [{ ...BEFORE.experience[0], highlights: ["Built dashboards", "Led the React migration"] }, BEFORE.experience[1]] };
    const appended = { ...BEFORE, experience: [{ ...BEFORE.experience[0], highlights: ["Built dashboards", "Led the React migration", "Cut load time"] }, BEFORE.experience[1]] };

    expect(rewrittenLines(BEFORE, rewritten)).toEqual([
      { path: "experience.0.highlights.1", before: "Led the migration", after: "Led the React migration" },
    ]);
    expect(rewrittenLines(BEFORE, appended)).toEqual([]);
  });

  it("knows a blank CV from one with text", () => {
    expect(hasText({ about_me: { full_name: "" }, summary: " ", experience: [], id: "x" })).toBe(false);
    expect(hasText(BEFORE)).toBe(true);
  });

  it("reads and writes a dotted path without touching the source", () => {
    expect(getAtPath(BEFORE, "experience.0.highlights.1")).toBe("Led the migration");
    const restored = setAtPath(BEFORE, "experience.0.highlights", ["A"]);
    expect(getAtPath(restored, "experience.0.highlights")).toEqual(["A"]);
    expect(BEFORE.experience[0].highlights).toEqual(["Built dashboards", "Led the migration"]);
  });

  it("changes nothing for a path through a prototype or an inherited name, and still writes a new field", () => {
    const builtIn = Object.prototype.hasOwnProperty.call;
    for (const path of [
      "experience.0.hasOwnProperty.call",
      "about_me.__proto__.polluted",
      "about_me.constructor.prototype.polluted",
      "summary.prototype.polluted",
      "experience.0.toString",
    ]) {
      expect(setAtPath(BEFORE, path, "yes")).toBe(BEFORE);
    }
    expect(Object.prototype.hasOwnProperty.call).toBe(builtIn);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const written = setAtPath(BEFORE, "about_me.phone", "123");
    expect(getAtPath(written, "about_me.phone")).toBe("123");
    expect(getAtPath(setAtPath(BEFORE, "extra.0.note", "n"), "extra.0.note")).toBe("n");
  });
});

describe("cvSuggestionStore", () => {
  beforeEach(() => useCvSuggestionStore.setState({ byCv: {}, parked: {}, writing: {}, runs: {} }));
  const changes = () => useCvSuggestionStore.getState().byCv["cv-1"];

  it("keeps the first text when Curri rewrites a line twice, and drops it when changed back", () => {
    const { record } = useCvSuggestionStore.getState();
    record("cv-1", { summary: "A" }, { summary: "B" }, "s1");
    record("cv-1", { summary: "B" }, { summary: "C" }, "s1");
    expect(changes()).toEqual([{ path: "summary", before: "A", after: "C" }]);
    expect(useCvSuggestionStore.getState().runs["cv-1"]).toBe("s1");

    record("cv-1", { summary: "C" }, { summary: "A" }, "s1");
    expect(changes()).toEqual([]);
  });

  it("records nothing for a CV Curri writes from blank, and marks it as being written", () => {
    // The run that writes it goes on.
    useChatStore.setState({ sessions: { s1: { streamState: "streaming", messages: [] } as unknown as SessionState } });
    const blank = { about_me: { full_name: "" }, summary: "", experience: [] };
    useCvSuggestionStore.getState().record("cv-1", blank, { ...blank, summary: "Frontend developer" }, "s1");
    useCvSuggestionStore.getState().record("cv-1", { ...blank, summary: "Frontend developer" }, { ...blank, summary: "Frontend engineer" }, "s1");

    expect(changes()).toBeUndefined();
    expect(useCvSuggestionStore.getState().writing["cv-1"]).toBe("s1");
  });

  it("records nothing for a CV the run made (FOCUS_CV) until the run ends", () => {
    const { markWriting, endRun, record } = useCvSuggestionStore.getState();
    markWriting("cv-1", "s1");
    record("cv-1", BEFORE, { ...BEFORE, summary: "Tailored summary" }, "s1");
    expect(changes()).toBeUndefined();

    endRun("s1");
    expect(useCvSuggestionStore.getState().writing).toEqual({});
    expect(useCvSuggestionStore.getState().runs).toEqual({});
    record("cv-1", BEFORE, { ...BEFORE, summary: "Shorter summary" }, "s2");
    expect(changes()).toEqual([{ path: "summary", before: BEFORE.summary, after: "Shorter summary" }]);
  });

  it("ends only the CVs of the session whose run ended", () => {
    const { markWriting, endRun } = useCvSuggestionStore.getState();
    markWriting("cv-1", "s1");
    markWriting("cv-2", "s2");
    endRun("s2");
    expect(useCvSuggestionStore.getState().writing).toEqual({ "cv-1": "s1" });
    expect(useCvSuggestionStore.getState().runs).toEqual({ "cv-1": "s1" });
  });

  it("parks a suggestion the CV's undo took back, and brings it back on redo", () => {
    const { record, prune } = useCvSuggestionStore.getState();
    record("cv-1", { summary: "Mine" }, { summary: "Curri's" }, "s1");

    prune("cv-1", { summary: "Mine" });
    expect(changes()).toEqual([]);

    prune("cv-1", { summary: "Curri's" });
    expect(changes()).toEqual([{ path: "summary", before: "Mine", after: "Curri's" }]);
    expect(useCvSuggestionStore.getState().parked["cv-1"]).toBeUndefined();
  });

  it("drops a bullet's suggestion once a bullet inserted before it moves another line to its path", () => {
    const { record, prune } = useCvSuggestionStore.getState();
    record("cv-1", { list: ["A", "B"] }, { list: ["A", "B2"] }, "s1");
    expect(changes()).toEqual([{ path: "list.1", before: "B", after: "B2" }]);

    // The user adds a bullet after "A": "list.1" is now the new, empty bullet.
    prune("cv-1", { list: ["A", "", "B2"] });
    expect(changes()).toEqual([]);
  });

  it("keeps the suggestions whose path still holds Curri's text and drops the deleted ones", () => {
    const { record, prune } = useCvSuggestionStore.getState();
    record("cv-1", { summary: "S", list: ["A", "B"] }, { summary: "S2", list: ["A2", "B"] }, "s1");

    prune("cv-1", { summary: "S2", list: ["B"] });
    expect(changes()).toEqual([{ path: "summary", before: "S", after: "S2" }]);
  });
});

describe("JobTab", () => {
  beforeEach(() => {
    mockPosting = null;
    mockPostingError = null;
    mockRefreshPosting.mockClear();
  });

  it("says the posting could not load, with Retry, instead of dropping its match and requirements", () => {
    mockPostingError = new Error("offline");
    renderUi(<JobTab cv={{ job_title: "Full Stack Developer", company_name: "Sablewind Games", posting_id: "posting-1" }} />);

    expect(screen.getByText("Could not load the job's match and requirements.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    expect(mockRefreshPosting).toHaveBeenCalledTimes(1);
  });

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
    expect(screen.queryByRole("img", { name: /match/ })).not.toBeInTheDocument();
  });

  it("shows the posting a CV was tailored for: its match ring and requirement chips", () => {
    mockPosting = {
      postingId: "posting-1",
      job: { title: "Full Stack Developer", company: "Sablewind Games", location: "Toronto", url: "https://jobs.example.com/1" },
      match: {
        overall: 82,
        summary: "Matches the React and TypeScript side.",
        requirements: [
          { text: "React", kind: "must", met: true },
          { text: "PostgreSQL", kind: "must", met: false },
        ],
        experience: { verdict: "close", requiredYears: 2, requiredLevel: null, candidateYears: 1.5 },
      },
    } as unknown as FeedItem;

    renderUi(
      <JobTab
        cv={{
          job_title: "Full Stack Developer",
          company_name: "Sablewind Games",
          job_description: "Build the player portal.",
          job_post_url: "https://example.com/stored",
          posting_id: "posting-1",
        }}
      />
    );

    expect(screen.getByRole("img", { name: "82% Strong match" })).toBeInTheDocument();
    expect(screen.getByText("Matches the React and TypeScript side.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Requirements" })).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.getByText("PostgreSQL")).toBeInTheDocument();
    expect(screen.getByText("2+ years")).toBeInTheDocument();
    expect(screen.getByText("Sablewind Games · Toronto")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View the full posting/ })).toHaveAttribute("href", "https://jobs.example.com/1");
  });

  it("lists the requirements with the posting's keywords picked out, the facts and how many are met", () => {
    mockPosting = {
      postingId: "posting-1",
      job: {
        title: "Full Stack Developer",
        company: "Sablewind Games",
        location: "Toronto",
        url: "https://jobs.example.com/1",
        isRemote: true,
        salaryMin: 80000,
        salaryMax: 120000,
        salaryCurrency: "USD",
        postedDate: "",
      },
      requirements: { mustHaveSkills: ["React", "PostgreSQL"], niceToHaveSkills: [], minYearsExperience: 2, seniority: "mid" },
      match: {
        overall: 82,
        summary: "Good fit.",
        requirements: [
          { text: "Strong React experience", kind: "must", met: true, evidence: "Built the Acme portal in React" },
          { text: "PostgreSQL in production", kind: "must", met: false, evidence: null },
        ],
        experience: null,
      },
    } as unknown as FeedItem;

    renderUi(<JobTab cv={{ job_title: "Full Stack Developer", company_name: "Sablewind Games", posting_id: "posting-1" }} />);

    expect(screen.getByText("Remote")).toBeInTheDocument();
    expect(screen.getByText("$80K - $120K/yr")).toBeInTheDocument();
    expect(screen.getByText("2+ yrs")).toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveAttribute("data-status", "met");
    expect(items[1]).toHaveAttribute("data-status", "missing");
    expect(screen.getByText("React", { selector: "span span" })).toBeInTheDocument();
    expect(screen.getByText("PostgreSQL", { selector: "span span" })).toBeInTheDocument();
    expect(screen.getByText("Built the Acme portal in React")).toBeInTheDocument();
    expect(screen.getByText("Requirements you meet")).toBeInTheDocument();
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Requirements you meet" })).toHaveAttribute("aria-valuenow", "50");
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
    fireEvent.click(screen.getByRole("button", { name: "Add bullet" }));
    expect(onAction.mock.calls).toEqual([["delete"], ["bullet"]]);
  });

  it("is the dark ink pill of the paper, whatever the theme", () => {
    const theme = createAppTheme();
    renderUi(<LineToolbar top={100} left={10} isBullet={false} canDeleteEntry={false} onAction={jest.fn()} />);

    expect(getComputedStyle(screen.getByRole("toolbar", { name: "Line" })).backgroundColor).toBe(
      hexToRgb(theme.tokens.paper.ink)
    );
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

  it("opens Rewrite with Curri as a menu under the bar, not a dialog: the quick choices run the rewrite", () => {
    const onAction = jest.fn();
    renderUi(<LineToolbar top={100} left={10} isBullet={false} canDeleteEntry={false} onAction={onAction} />);
    const rewrite = screen.getByRole("button", { name: "Rewrite with Curri" });
    expect(rewrite).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(rewrite);
    const menu = screen.getByRole("group", { name: "Rewrite with Curri" });
    expect(rewrite).toHaveAttribute("aria-expanded", "true");
    expect(rewrite).toHaveAttribute("aria-controls", menu.id);
    expect(screen.getByRole("toolbar", { name: "Line" })).toContainElement(menu);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(menu).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Shorter",
      "Stronger",
      "More specific",
      "Fix grammar",
    ]);
    expect(within(menu).getByRole("button", { name: "Shorter" })).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();

    fireEvent.click(within(menu).getByRole("button", { name: "More specific" }));
    expect(onAction).toHaveBeenCalledWith("rewrite", "more_specific");
  });

  it("runs the user's own instruction with Enter, up to 300 characters, and never a blank one", () => {
    const onAction = jest.fn();
    renderUi(<LineToolbar top={100} left={10} isBullet={false} canDeleteEntry={false} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: "Rewrite with Curri" }));
    const field = screen.getByRole("textbox", { name: "Tell Curri what to change" });
    expect(field).toHaveAttribute("maxLength", "300");

    fireEvent.change(field, { target: { value: "   " } });
    fireEvent.submit(field.closest("form")!);
    expect(onAction).not.toHaveBeenCalled();

    fireEvent.change(field, { target: { value: "  Mention the team size  " } });
    fireEvent.submit(field.closest("form")!);
    expect(onAction).toHaveBeenCalledWith("rewrite", "Mention the team size");
  });

  it("closes the rewrite menu with Escape and puts the focus back on its button, the bar staying", () => {
    const onAction = jest.fn();
    renderUi(<LineToolbar top={100} left={10} isBullet={false} canDeleteEntry={false} onAction={onAction} />);
    const rewrite = screen.getByRole("button", { name: "Rewrite with Curri" });
    fireEvent.click(rewrite);

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Tell Curri what to change" }), { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Rewrite with Curri" })).not.toBeInTheDocument();
    expect(rewrite).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();

    // A second click closes it too.
    fireEvent.click(rewrite);
    fireEvent.click(rewrite);
    expect(screen.queryByRole("group", { name: "Rewrite with Curri" })).not.toBeInTheDocument();
  });
});

function hexToRgb(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
