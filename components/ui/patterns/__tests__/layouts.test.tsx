import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CollectionLayout from "../CollectionLayout";
import DocumentLayout from "../DocumentLayout";
import FlowLayout from "../FlowLayout";
import WorkspaceLayout, { INSPECTOR_OPEN_KEY } from "../WorkspaceLayout";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("CollectionLayout", () => {
  it("shows the header, toolbar and cards, and no bulk bar while nothing is selected", () => {
    renderUi(
      <CollectionLayout header={<h1>CVs</h1>} toolbar={<div>toolbar</div>} bulkActions={<button type="button">Archive</button>}>
        <article>Frontend Developer</article>
      </CollectionLayout>
    );

    expect(screen.getByRole("heading", { name: "CVs" })).toBeInTheDocument();
    expect(screen.getByText("toolbar")).toBeInTheDocument();
    expect(screen.getByText("Frontend Developer")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Bulk actions" })).not.toBeInTheDocument();
  });

  it("shows the bulk bar with the count once cards are selected", () => {
    renderUi(
      <CollectionLayout header={<h1>CVs</h1>} selectedCount={2} bulkActions={<button type="button">Archive</button>}>
        <article>Frontend Developer</article>
      </CollectionLayout>
    );

    const bar = screen.getByRole("region", { name: "Bulk actions" });
    expect(bar).toHaveTextContent("2 selected");
    expect(bar).toContainElement(screen.getByRole("button", { name: "Archive" }));
  });
});

describe("WorkspaceLayout", () => {
  it("puts the inspector beside the canvas and its toolbar", () => {
    renderUi(
      <WorkspaceLayout inspector={<div>inspector</div>} toolbar={<button type="button">Finalize and PDF</button>}>
        <div>canvas</div>
      </WorkspaceLayout>
    );

    expect(screen.getByRole("complementary", { name: "Inspector" })).toHaveTextContent("inspector");
    expect(screen.getByRole("toolbar", { name: "Canvas" })).toContainElement(screen.getByRole("button", { name: "Finalize and PDF" }));
    expect(screen.getByText("canvas")).toBeInTheDocument();
  });

  describe("the inspector's side panel", () => {
    const renderWorkspace = () =>
      renderUi(
        <WorkspaceLayout inspector={<div>inspector</div>} toolbar={<button type="button">Finalize and PDF</button>}>
          <div>canvas</div>
        </WorkspaceLayout>
      );

    beforeEach(() => window.localStorage.clear());

    it("is open by default, before the canvas, and keeps the toolbar above the canvas only", () => {
      renderWorkspace();
      const inspector = screen.getByRole("complementary", { name: "Inspector" });
      const toolbar = screen.getByRole("toolbar", { name: "Canvas" });

      expect(inspector.compareDocumentPosition(screen.getByText("canvas")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(inspector).not.toContainElement(toolbar);
      expect(screen.getByRole("button", { name: "Close inspector" })).toHaveAttribute("aria-controls", inspector.id);
    });

    it("starts its toolbar with the Panel button, pressed while the panel is open", () => {
      renderWorkspace();
      const toolbar = screen.getByRole("toolbar", { name: "Canvas" });
      const panel = within(toolbar).getByRole("button", { name: "Panel" });
      const inspector = screen.getByRole("complementary", { name: "Inspector" });

      expect(toolbar.firstElementChild).toBe(panel);
      expect(panel).toHaveAttribute("aria-expanded", "true");
      expect(panel).toHaveAttribute("aria-controls", inspector.id);
      // Pressed: the accent's tint and line while open.
      const accent = createAppTheme().palette.primary;
      expect(panel).toHaveStyle({ backgroundColor: accent.soft, borderColor: accent.line });

      fireEvent.click(panel);
      expect(panel).toHaveAttribute("aria-expanded", "false");
      expect(panel).not.toHaveAttribute("aria-controls");
      expect(panel).not.toHaveStyle({ backgroundColor: accent.soft });
    });

    it("has the Panel button even without a toolbar of its own", () => {
      renderUi(
        <WorkspaceLayout inspector={<div>inspector</div>}>
          <div>canvas</div>
        </WorkspaceLayout>
      );
      expect(within(screen.getByRole("toolbar", { name: "Canvas" })).getByRole("button", { name: "Panel" })).toBeInTheDocument();
    });

    it("floats below the toolbar, whatever its height, so the toolbar stays usable", () => {
      const rect = Element.prototype.getBoundingClientRect;
      jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
        return this.getAttribute("role") === "toolbar" ? ({ height: 88, width: 0, top: 0 } as DOMRect) : rect.call(this);
      });
      try {
        renderWorkspace();
        // No container width in jsdom: it floats.
        expect(screen.getByRole("complementary", { name: "Inspector" }).parentElement).toHaveStyle({ top: "88px" });
      } finally {
        jest.restoreAllMocks();
      }
    });

    it("closes with the Panel button or the edge tab and opens with the button, and the viewer's choice is remembered", () => {
      jest.useFakeTimers();
      try {
        const first = renderWorkspace();
        fireEvent.click(screen.getByRole("button", { name: "Close inspector" }));
        expect(window.localStorage.getItem(INSPECTOR_OPEN_KEY)).toBe("0");
        act(() => {
          jest.advanceTimersByTime(createAppTheme().tokens.motion.slow);
        });
        expect(screen.queryByRole("complementary", { name: "Inspector" })).not.toBeInTheDocument();
        // Nothing at the canvas's edge: only the toolbar's button opens it.
        expect(screen.queryByRole("button", { name: "Close inspector" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Open inspector" })).not.toBeInTheDocument();
        first.unmount();

        // The next workspace starts the way it was left.
        renderWorkspace();
        expect(screen.queryByRole("complementary", { name: "Inspector" })).not.toBeInTheDocument();
        const panel = screen.getByRole("button", { name: "Panel" });
        expect(panel).toHaveAttribute("aria-expanded", "false");
        fireEvent.click(panel);
        expect(screen.getByRole("complementary", { name: "Inspector" })).toBeInTheDocument();
        expect(window.localStorage.getItem(INSPECTOR_OPEN_KEY)).toBe("1");

        fireEvent.click(screen.getByRole("button", { name: "Panel" }));
        expect(window.localStorage.getItem(INSPECTOR_OPEN_KEY)).toBe("0");
      } finally {
        jest.useRealTimers();
      }
    });

    it("gives focus back to the Panel button when the panel closes, from the edge tab or from inside", () => {
      renderWorkspace();
      const panel = screen.getByRole("button", { name: "Panel" });
      fireEvent.click(screen.getByRole("button", { name: "Close inspector" }));
      expect(panel).toHaveFocus();

      fireEvent.click(panel);
      act(() => screen.getByRole("complementary", { name: "Inspector" }).focus());
      fireEvent.click(panel);
      expect(panel).toHaveFocus();
    });

    it("takes focus when the Panel button opens it floating", () => {
      window.localStorage.setItem(INSPECTOR_OPEN_KEY, "0");
      renderWorkspace();
      const panel = screen.getByRole("button", { name: "Panel" });
      act(() => panel.focus());
      // No container width in jsdom: it floats.
      fireEvent.click(panel);
      expect(screen.getByRole("complementary", { name: "Inspector" })).toHaveFocus();
    });

    it("moves under the canvas on a phone, with no toggle", () => {
      const original = window.matchMedia;
      window.matchMedia = jest.fn().mockImplementation((query: string) => ({
        matches: query.includes("max-width"),
        media: query,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }));
      try {
        renderWorkspace();
        const inspector = screen.getByRole("complementary", { name: "Inspector" });
        expect(screen.getByText("canvas").compareDocumentPosition(inspector) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.queryByRole("button", { name: /inspector$/ })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Panel" })).not.toBeInTheDocument();
        expect(within(screen.getByRole("toolbar", { name: "Canvas" })).getByRole("button", { name: "Finalize and PDF" })).toBeInTheDocument();
      } finally {
        window.matchMedia = original;
      }
    });

    it("stacks the canvas and the inspector in a grid on a phone, so the page's iframe keeps a height", () => {
      const original = window.matchMedia;
      window.matchMedia = jest.fn().mockImplementation((query: string) => ({
        matches: query.includes("max-width"),
        media: query,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }));
      try {
        renderWorkspace();
        // A stretched grid item has a definite height, which `height: 100%` inside the canvas resolves against; in a
        // flex row of auto height the iframe fell back to the browser's 150px.
        const stack = screen.getByRole("complementary", { name: "Inspector" }).parentElement;
        expect(stack).toHaveStyle({ display: "grid" });
        expect(stack).toContainElement(screen.getByRole("toolbar", { name: "Canvas" }).parentElement);
      } finally {
        window.matchMedia = original;
      }
    });
  });
});

describe("DocumentLayout", () => {
  it("links each outline entry to its section", () => {
    renderUi(
      <DocumentLayout outline={[{ id: "experience", label: "Experience", count: 2 }, { id: "skills", label: "Skills" }]}>
        <section id="experience">Experience</section>
      </DocumentLayout>
    );

    const nav = screen.getByRole("navigation", { name: "Outline" });
    expect(nav.querySelectorAll("a")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Experience/ })).toHaveAttribute("href", "#experience");
    expect(screen.getByRole("link", { name: /Experience/ })).toHaveTextContent("2");
  });

  it("marks a section with suggestions pending by a dot and their count, and nothing at 0", () => {
    renderUi(
      <DocumentLayout
        outline={[
          { id: "experience", label: "Experience", count: 5, pending: 3 },
          { id: "education", label: "Education", count: 1, pending: 1 },
          { id: "skills", label: "Skills", count: 2, pending: 0 },
          { id: "about", label: "About" },
        ]}
      >
        <section id="experience">Experience</section>
      </DocumentLayout>
    );

    const marker = screen.getByRole("img", { name: "3 suggestions" });
    expect(marker).toHaveTextContent("3");
    expect(screen.getByRole("link", { name: /Experience/ })).toContainElement(marker);
    // The entry count stays.
    expect(screen.getByRole("link", { name: /Experience/ })).toHaveTextContent("Experience35");
    expect(screen.getByRole("img", { name: "1 suggestion" })).toHaveTextContent("1");
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Skills 2" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toBeInTheDocument();

    // The select names them too, with the count in brackets; a section with none reads as before.
    const select = screen.getByRole("combobox", { name: "Outline", hidden: true });
    expect(Array.from((select as HTMLSelectElement).options).map((option) => option.textContent)).toEqual([
      "Experience (5) · 3 suggestions",
      "Education (1) · 1 suggestion",
      "Skills (2)",
      "About",
    ]);
  });

  it("puts the header and the outline and document grid in one wrapper, so the header ends where the document does", () => {
    renderUi(
      <DocumentLayout header={<h1>Profile</h1>} outline={[{ id: "experience", label: "Experience" }]}>
        <section id="experience">Experience</section>
      </DocumentLayout>
    );

    const wrapper = screen.getByRole("heading", { name: "Profile" }).parentElement!;
    expect(wrapper).toContainElement(screen.getByRole("navigation", { name: "Outline" }));
    expect(wrapper).toContainElement(screen.getByText("Experience", { selector: "section" }));
    expect(wrapper).toHaveStyle({ maxWidth: "calc(210px + 28px + 820px)" });
  });

  it("marks the section in view, starting with the first, and the one followed", () => {
    renderUi(
      <DocumentLayout outline={[{ id: "experience", label: "Experience" }, { id: "skills", label: "Skills" }]}>
        <section id="experience" tabIndex={-1}>Experience</section>
        <section id="skills" tabIndex={-1}>Skills</section>
      </DocumentLayout>
    );

    expect(screen.getByRole("link", { name: "Experience" })).toHaveAttribute("aria-current", "location");
    fireEvent.click(screen.getByRole("link", { name: "Skills" }));
    expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "location");
    expect(screen.getByRole("link", { name: "Experience" })).not.toHaveAttribute("aria-current");
  });

  it("offers the outline as a select for narrow widths, which moves focus to the section chosen", () => {
    renderUi(
      <DocumentLayout outline={[{ id: "experience", label: "Experience", count: 2 }, { id: "skills", label: "Skills" }]}>
        <section id="experience" tabIndex={-1}>Experience</section>
        <section id="skills" tabIndex={-1}>Skills</section>
      </DocumentLayout>
    );

    // Hidden here: jsdom has no container width, so the wide outline shows.
    const select = screen.getByRole("combobox", { name: "Outline", hidden: true });
    expect(Array.from((select as HTMLSelectElement).options).map((option) => option.textContent)).toEqual(["Experience (2)", "Skills"]);
    fireEvent.change(select, { target: { value: "skills" } });

    expect(screen.getByText("Skills", { selector: "section" })).toHaveFocus();
    expect(select).toHaveValue("skills");
  });

  describe("following a link", () => {
    const scrollIntoView = jest.fn();
    // The page's IntersectionObserver, to report a scroll by hand.
    let observe: () => void = () => {};

    const renderDocument = () =>
      renderUi(
        <DocumentLayout outline={[{ id: "experience", label: "Experience" }, { id: "projects", label: "Projects" }, { id: "skills", label: "Skills" }]}>
          {["experience", "projects", "skills"].map((id) => (
            <section key={id} id={id} tabIndex={-1} aria-label={id}>
              <h2 data-section-heading>{id}</h2>
            </section>
          ))}
        </DocumentLayout>
      );

    /** Puts the tops of the sections at these positions, as a scroll would. */
    const placeSections = (tops: Record<string, number>) => {
      for (const [id, top] of Object.entries(tops)) {
        jest.spyOn(document.getElementById(id)!, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
      }
    };

    const setReducedMotion = (reduced: boolean) => {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: (query: string) => ({ matches: reduced && query.includes("reduce"), addEventListener: jest.fn(), removeEventListener: jest.fn() }),
      });
    };

    beforeEach(() => {
      jest.useFakeTimers();
      scrollIntoView.mockClear();
      Element.prototype.scrollIntoView = scrollIntoView;
      setReducedMotion(false);
      window.history.replaceState(null, "", "/");
      (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
        constructor(callback: () => void) {
          observe = callback;
        }
        observe() {}
        disconnect() {}
      };
    });

    afterEach(() => {
      jest.useRealTimers();
      delete (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    });

    /** Scroll events from the page while it scrolls for this long, then its scroll end. */
    const scrollFor = (ms: number) => {
      for (let at = 0; at < ms; at += 50) {
        act(() => {
          document.dispatchEvent(new Event("scroll"));
          jest.advanceTimersByTime(50);
        });
      }
    };

    it("scrolls smoothly to the section, focuses it, puts it in the address and lights its heading once there", () => {
      renderDocument();

      const link = screen.getByRole("link", { name: "Skills" });
      const click = fireEvent.click(link);

      // The browser does not jump: the page scrolls there.
      expect(click).toBe(false);
      const skills = screen.getByRole("region", { name: "skills" });
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.contexts[0]).toBe(skills);
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
      expect(skills).toHaveFocus();
      expect(window.location.hash).toBe("#skills");
      expect(skills).not.toHaveAttribute("data-flash");

      act(() => {
        document.body.dispatchEvent(new Event("scrollend"));
      });
      expect(skills).toHaveAttribute("data-flash");
      act(() => {
        jest.advanceTimersByTime(1200);
      });
      expect(skills).not.toHaveAttribute("data-flash");
    });

    it("lights the heading when a long scroll ends, even in a browser without scroll end events", () => {
      renderDocument();

      fireEvent.click(screen.getByRole("link", { name: "Skills" }));
      const skills = screen.getByRole("region", { name: "skills" });
      scrollFor(2000);
      expect(skills).not.toHaveAttribute("data-flash");
      expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "location");

      // No scroll event for a moment: the scroll is over.
      act(() => {
        jest.advanceTimersByTime(150);
      });
      expect(skills).toHaveAttribute("data-flash");
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(skills).toHaveAttribute("data-flash");
    });

    it("lights the heading at once when the section is already in place and nothing scrolls", () => {
      renderDocument();

      fireEvent.click(screen.getByRole("link", { name: "Experience" }));
      act(() => {
        jest.advanceTimersByTime(150);
      });

      expect(screen.getByRole("region", { name: "experience" })).toHaveAttribute("data-flash");
    });

    it("jumps without smooth scrolling when reduced motion is asked for", () => {
      setReducedMotion(true);
      renderDocument();

      fireEvent.click(screen.getByRole("link", { name: "Projects" }));

      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
      expect(screen.getByRole("region", { name: "projects" })).toHaveFocus();
    });

    it("keeps the followed link marked while the page scrolls past other sections, until the scroll ends", () => {
      renderDocument();

      fireEvent.click(screen.getByRole("link", { name: "Skills" }));
      // On the way down, Projects passes the top third of the screen.
      placeSections({ experience: -400, projects: 100, skills: 600 });
      act(() => observe());
      expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "location");

      act(() => {
        document.getElementById("experience")!.parentElement!.dispatchEvent(new Event("scrollend"));
      });
      placeSections({ experience: -900, projects: -400, skills: 16 });
      act(() => observe());
      expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "location");
      placeSections({ experience: -400, projects: 100, skills: 600 });
      act(() => observe());
      expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "location");
    });

    it("lets the marked link follow the page again when a scroll stops with no scroll end, or after 3 seconds", () => {
      renderDocument();

      fireEvent.click(screen.getByRole("link", { name: "Skills" }));
      scrollFor(500);
      act(() => {
        jest.advanceTimersByTime(150);
      });
      placeSections({ experience: -400, projects: 100, skills: 600 });
      act(() => observe());
      expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "location");

      fireEvent.click(screen.getByRole("link", { name: "Skills" }));
      scrollFor(3000);
      placeSections({ experience: -400, projects: 100, skills: 600 });
      act(() => observe());

      expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "location");
    });

    it("uses the same scroll for the select", () => {
      renderDocument();

      fireEvent.change(screen.getByRole("combobox", { name: "Outline", hidden: true }), { target: { value: "projects" } });

      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
      act(() => {
        document.body.dispatchEvent(new Event("scrollend"));
      });
      expect(screen.getByRole("region", { name: "projects" })).toHaveAttribute("data-flash");
    });

    it("leaves a click with a modifier key to the browser, for a new tab", () => {
      renderDocument();

      const click = fireEvent.click(screen.getByRole("link", { name: "Skills" }), { ctrlKey: true });

      expect(click).toBe(true);
      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });
});

describe("FlowLayout", () => {
  it("shows the header and the steps in one column", () => {
    renderUi(
      <FlowLayout header={<h1>New CV</h1>}>
        <p>Paste a posting</p>
      </FlowLayout>
    );

    expect(screen.getByRole("heading", { name: "New CV" })).toBeInTheDocument();
    expect(screen.getByText("Paste a posting")).toBeInTheDocument();
  });
});
