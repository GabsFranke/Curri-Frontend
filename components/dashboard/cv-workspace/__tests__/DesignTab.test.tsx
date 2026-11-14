import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DesignTab, { FONT_PAIRS } from "../DesignTab";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { StyleVariables } from "@/types/style.types";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { pickerState, resetPickerState } from "@/components/dashboard/templates/gallery/pickerHooks.harness";
import { revalidateTemplateLists } from "@/hooks/useTemplates";

const mockDuplicateTemplate = jest.fn();
const mockUpdateTemplate = jest.fn();
const mockShowSnackbar = jest.fn();
let mockTemplates: { id: string; name: string; style_variables: object }[] = [];
/** Holds a template fetch until a test lets it go. */
let mockFetchGate: ((url: string) => Promise<void>) | null = null;

jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock() }));
jest.mock("@/hooks/useTemplateData", () => ({
  templateKey: (id: string) => `/api/v1/templates/${id}`,
  useTemplateData: () => ({ template: null }),
}));
// `GET /templates/:id`: switching fetches the whole template, because the list carries no styles.
jest.mock("@/lib/swrFetchers", () => ({
  swrFetcher: async (url: string) => {
    await mockFetchGate?.(url);
    return mockTemplates.find((template) => url.endsWith(`/${template.id}`));
  },
}));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ duplicateTemplate: mockDuplicateTemplate, updateTemplate: mockUpdateTemplate }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/components/dashboard/templates/TemplateThumbnail", () => ({ __esModule: true, default: () => null }));

/** A template like ATS Modern: nested groups, lengths in pt, mm and px, string numbers and weights. */
const STYLES = {
  colors: { text: { body: "#333333", headings: "#000000" }, theme: { accent: "#2c5282", divider: "#dddddd" } },
  layout: {
    page: { margin_top: "15mm", margin_right: "15mm", margin_bottom: "15mm", margin_left: "15mm", allow_item_breaks: false },
    spacing: { between_sections: "24px" },
  },
  typography: {
    font_size: { body: "11pt", page_title: "24pt", section_header: "14pt" },
    font_family: { body: "'Helvetica Neue', Helvetica, Arial, sans-serif", headings: "'Merriweather', serif" },
    font_weight: { body: "400", headings: "700" },
    line_spacing: { paragraph: "1.5" },
  },
} as unknown as StyleVariables;

/** A template that names its variables its own way (like Corporate Creative Fusion): flat colours, loose layout values. */
const OTHER_STYLES = {
  colors: { primary: "#0d7d7f", text_primary: "#212529", text_body: "#343a40" },
  layout: {
    page: { margin_top: "15mm", margin_right: "15mm", margin_bottom: "15mm", margin_left: "15mm" },
    border_radius: "4px",
    spacing_sections: "36px",
  },
  typography: {
    font_size: { h1: "36px" },
    font_weight: { headings: 600 },
    line_height: { body: 1.6 },
  },
} as unknown as StyleVariables;

const at = (styles: unknown, path: string) =>
  path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], styles);

const theme = createAppTheme();
const NOTE = "Editing ATS Modern. Changes save as you go.";

function renderStyles(styles: StyleVariables, refreshKey?: number) {
  const onStylesChange = jest.fn();
  const view = render(
    <ThemeProvider theme={theme}>
      <DesignTab styles={styles} refreshKey={refreshKey} onStylesChange={onStylesChange} note={NOTE} />
    </ThemeProvider>
  );
  const rerender = (next: StyleVariables, nextKey = refreshKey) =>
    view.rerender(
      <ThemeProvider theme={theme}>
        <DesignTab styles={next} refreshKey={nextKey} onStylesChange={onStylesChange} note={NOTE} />
      </ThemeProvider>
    );
  /** The styles of the last change, after the tab's short delay. */
  const written = () => {
    act(() => {
      jest.advanceTimersByTime(60);
    });
    return onStylesChange.mock.calls.at(-1)?.[0] as StyleVariables;
  };
  return { onStylesChange, rerender, written };
}

/** A group's details element, by its title. */
const group = (title: string) => screen.getByText(title, { selector: "summary > span" }).closest("details")!;
const section = (name: string) => screen.getByRole("group", { name });
const groupTitles = () => screen.queryAllByText(/.+/, { selector: "summary > span:first-child" }).map((node) => node.textContent);
const search = (text: string) => fireEvent.change(screen.getByRole("searchbox", { name: "Search settings" }), { target: { value: text } });

beforeEach(() => {
  jest.useFakeTimers();
  resetPickerState();
  mockTemplates = [];
});
afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
  document.getElementById("font-picker-faces")?.remove();
});

describe("DesignTab groups", () => {
  it("shows every variable in the template's own groups: Typography, Colors, Spacing and layout, with counts", () => {
    renderStyles(STYLES);

    expect(screen.getByText(NOTE)).toBeInTheDocument();
    expect(groupTitles()).toEqual(["Typography", "Colors", "Spacing and layout"]);
    expect(within(group("Typography")).getByText("9", { selector: "summary > span" })).toBeInTheDocument();
    expect(within(group("Colors")).getByText("5", { selector: "summary > span" })).toBeInTheDocument();
    expect(within(group("Spacing and layout")).getByText("7", { selector: "summary > span" })).toBeInTheDocument();
    // Typography and Colors open, the rest closed.
    expect(group("Typography")).toHaveAttribute("open");
    expect(group("Colors")).toHaveAttribute("open");
    expect(group("Spacing and layout")).not.toHaveAttribute("open");
  });

  it("orders the sections sensibly, with readable titles and labels", () => {
    renderStyles(STYLES);

    const titles = (details: HTMLElement) => within(details).getAllByRole("heading", { level: 4 }).map((node) => node.textContent);
    expect(titles(group("Typography"))).toEqual(["Font family", "Font size", "Font weight", "Line spacing"]);
    expect(titles(group("Colors"))).toEqual(["Theme", "Text"]);
    expect(titles(group("Spacing and layout"))).toEqual(["Page", "Spacing"]);
    expect(within(section("Font size")).getByRole("slider", { name: "Section header" })).toBeInTheDocument();
    expect(within(section("Page")).getByRole("switch", { name: "Let entries break across pages" })).toBeInTheDocument();
  });

  it("gives each variable its control: font pickers, sliders with units, weights and colours", () => {
    renderStyles(STYLES);

    expect(within(section("Font family")).getByRole("combobox", { name: /^Headings/ })).toHaveTextContent("Merriweather");
    expect(within(section("Font size")).getByRole("spinbutton", { name: "Page title" })).toHaveValue("24");
    expect(within(section("Font weight")).getByRole("combobox", { name: /^Headings/ })).toHaveTextContent("Bold");
    expect(within(section("Line spacing")).getByRole("spinbutton", { name: "Paragraph" })).toHaveValue("1.5");
    expect(within(section("Theme")).getByRole("button", { name: "Accent #2c5282" })).toBeInTheDocument();
    expect(within(section("Page")).getByRole("spinbutton", { name: "Margin left" })).toHaveValue("15");
    expect(within(section("Spacing")).getByRole("spinbutton", { name: "Between sections" })).toHaveValue("24");
  });

  it("puts a template's loose variables under its groups, and the group's own ones last as Other", () => {
    renderStyles(OTHER_STYLES);

    expect(within(group("Colors")).queryAllByRole("heading", { level: 4 })).toHaveLength(0);
    expect(within(group("Colors")).getByRole("button", { name: "Text primary #212529" })).toBeInTheDocument();
    const layoutTitles = within(group("Spacing and layout")).getAllByRole("heading", { level: 4 }).map((node) => node.textContent);
    expect(layoutTitles).toEqual(["Page", "Other"]);
    expect(within(section("Other")).getByRole("spinbutton", { name: "Border radius" })).toHaveValue("4");
    expect(within(section("Font size")).getByRole("slider", { name: "Heading 1" })).toBeInTheDocument();
  });

  it("writes nothing when the tab opens, a group opens, or a picker opens and closes", () => {
    const { onStylesChange } = renderStyles(STYLES);

    fireEvent.click(within(group("Spacing and layout")).getByText("Spacing and layout"));
    fireEvent.click(screen.getByRole("button", { name: "Accent #2c5282" }));
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Accent" }), { key: "Escape" });
    fireEvent.mouseDown(within(section("Font family")).getByRole("combobox", { name: /^Body/ }));
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    act(() => {
      jest.advanceTimersByTime(500);
    });

    expect(onStylesChange).not.toHaveBeenCalled();
  });
});

describe("DesignTab writes", () => {
  it.each([
    ["Font size", "slider", "Page title", 30, "typography.font_size.page_title", "30pt"],
    ["Line spacing", "slider", "Paragraph", 1.6, "typography.line_spacing.paragraph", "1.6"],
    ["Page", "slider", "Margin top", 20, "layout.page.margin_top", "20mm"],
    ["Spacing", "slider", "Between sections", 12, "layout.spacing.between_sections", "12px"],
  ])("%s: the %s %s writes its own variable with its unit", (sectionName, role, name, value, path, expected) => {
    const { written } = renderStyles(STYLES);

    fireEvent.change(within(section(sectionName)).getByRole(role, { name }), { target: { value } });
    const styles = written();

    expect(at(styles, path)).toBe(expected);
    // Nothing else changed.
    expect(at(styles, "layout.page.margin_right")).toBe("15mm");
  });

  it("writes a typed size, a font, a weight, a colour and a switch to their variables", () => {
    const { written } = renderStyles(STYLES);

    const size = within(section("Font size")).getByRole("spinbutton", { name: "Body" });
    fireEvent.change(size, { target: { value: "10.5" } });
    fireEvent.keyDown(size, { key: "Enter" });
    fireEvent.mouseDown(within(section("Font family")).getByRole("combobox", { name: /^Body/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Inter" }));
    fireEvent.mouseDown(within(section("Font weight")).getByRole("combobox", { name: /^Headings/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Semibold/ }));
    fireEvent.click(screen.getByRole("button", { name: "Divider #dddddd" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Divider" })).getByRole("radio", { name: "Teal" }));
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Divider" }), { key: "Escape" });
    fireEvent.click(screen.getByRole("switch", { name: "Let entries break across pages" }));
    const styles = written();

    expect(at(styles, "typography.font_size.body")).toBe("10.5pt");
    expect(at(styles, "typography.font_family.body")).toBe("'Inter', sans-serif");
    expect(at(styles, "typography.font_weight.headings")).toBe("600");
    expect(at(styles, "colors.theme.divider")).toBe("#0f6e6e");
    expect(at(styles, "layout.page.allow_item_breaks")).toBe(true);
  });

  it("offers the six accents and the template's own colours in every colour picker", () => {
    renderStyles(STYLES);

    fireEvent.click(screen.getByRole("button", { name: "Body #333333" }));
    const dialog = screen.getByRole("dialog", { name: "Body" });

    expect(within(within(dialog).getByRole("radiogroup", { name: "Accents" })).getAllByRole("radio")).toHaveLength(6);
    const own = within(within(dialog).getByRole("radiogroup", { name: "This template" })).getAllByRole("radio");
    expect(own.map((swatch) => swatch.getAttribute("aria-label"))).toEqual(["Theme accent", "Theme divider", "Text body", "Text headings"]);
  });

  it("sets all four margins at once, reading Mixed while they differ", () => {
    const uneven = {
      ...STYLES,
      layout: { ...STYLES.layout, page: { ...(STYLES.layout.page as Record<string, unknown>), margin_left: "25mm" } },
    } as unknown as StyleVariables;
    const { onStylesChange, written, rerender } = renderStyles(uneven);
    const all = () => within(section("Page")).getByRole("slider", { name: "All margins" });

    expect(all()).toHaveAttribute("aria-valuetext", "Mixed");
    act(() => {
      jest.advanceTimersByTime(60);
    });
    expect(onStylesChange).not.toHaveBeenCalled();

    fireEvent.change(all(), { target: { value: 18 } });
    const styles = written();
    for (const side of ["top", "right", "bottom", "left"]) expect(at(styles, `layout.page.margin_${side}`)).toBe("18mm");
    rerender(styles);
    expect(all()).toHaveAttribute("aria-valuetext", "18 mm");
  });

  it("uses the accent for the headings, sends a new accent to both, and stops back at the template's heading colour", () => {
    const { written, rerender } = renderStyles(STYLES);
    const headingSwitch = () => screen.getByRole("switch", { name: "Use the accent for section headings" });
    const pickAccent = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name: /^Accent #/ }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "Accent" })).getByRole("radio", { name }));
      fireEvent.keyDown(screen.getByRole("dialog", { name: "Accent" }), { key: "Escape" });
    };

    expect(within(section("Theme")).getByRole("switch", { name: "Use the accent for section headings" })).not.toBeChecked();
    fireEvent.click(headingSwitch());
    let styles = written();
    expect(at(styles, "colors.text.headings")).toBe("#2c5282");

    rerender(styles);
    expect(headingSwitch()).toBeChecked();
    pickAccent("Teal");
    styles = written();
    expect(at(styles, "colors.theme.accent")).toBe("#0f6e6e");
    expect(at(styles, "colors.text.headings")).toBe("#0f6e6e");

    rerender(styles);
    fireEvent.click(headingSwitch());
    expect(at(written(), "colors.text.headings")).toBe("#000000");
  });

  it("shows a value that changed elsewhere (an undo) in its control", () => {
    const { rerender } = renderStyles(STYLES);
    const field = within(section("Font size")).getByRole("spinbutton", { name: "Body" });

    rerender({
      ...STYLES,
      typography: { ...STYLES.typography, font_size: { ...(STYLES.typography.font_size as Record<string, unknown>), body: "12pt" } },
    } as StyleVariables);

    expect(field).toHaveValue("12");
  });

  it("leaves Reset to the template workspace's toolbar, and offers no Save as my template", () => {
    renderStyles(STYLES);

    expect(screen.queryByRole("button", { name: /Reset/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save as my template" })).not.toBeInTheDocument();
  });
});

describe("DesignTab gestures", () => {
  const dragPageTitle = (value: number) => fireEvent.change(within(section("Font size")).getByRole("slider", { name: "Page title" }), { target: { value } });
  const histories = (mock: jest.Mock) => mock.mock.calls.map((call) => call[1]?.history);

  it("makes one history entry per drag: the first step has it, the rest continue it, and the next drag has its own", () => {
    const { onStylesChange, written } = renderStyles(STYLES);

    for (const value of [26, 28, 30]) {
      dragPageTitle(value);
      written();
    }
    expect(histories(onStylesChange)).toEqual([true, false, false]);

    fireEvent.pointerUp(document);
    dragPageTitle(32);
    written();
    dragPageTitle(34);
    written();
    expect(histories(onStylesChange)).toEqual([true, false, false, true, false]);
  });

  it("keeps a last step that reaches the tab after the pointer went up in the drag's entry", () => {
    const { onStylesChange, written } = renderStyles(STYLES);

    dragPageTitle(26);
    dragPageTitle(28);
    fireEvent.pointerUp(document);
    written();

    expect(onStylesChange).toHaveBeenCalledTimes(1);
    expect(histories(onStylesChange)).toEqual([true]);
  });

  it("starts an entry for each key press, and when another control takes over", () => {
    const { onStylesChange, written } = renderStyles(STYLES);

    dragPageTitle(26);
    written();
    fireEvent.change(within(section("Font size")).getByRole("slider", { name: "Body" }), { target: { value: 12 } });
    written();
    fireEvent.keyUp(document);
    fireEvent.change(within(section("Font size")).getByRole("slider", { name: "Body" }), { target: { value: 13 } });
    written();

    expect(histories(onStylesChange)).toEqual([true, true, true]);
  });

  it("writes nothing for a value that is already there, even after a drag that came back to it", () => {
    const { onStylesChange } = renderStyles(STYLES);

    dragPageTitle(30);
    dragPageTitle(24);
    act(() => {
      jest.advanceTimersByTime(60);
    });

    expect(onStylesChange).not.toHaveBeenCalled();

    // The entry the skipped drag would have made goes to the next real change.
    dragPageTitle(30);
    act(() => {
      jest.advanceTimersByTime(60);
    });
    expect(histories(onStylesChange)).toEqual([true]);
  });
});

describe("DesignTab font pairing", () => {
  const inter = FONT_PAIRS.find((pair) => pair.id === "sans")!;
  const choosePairing = (name: string) => {
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /^Font pairing/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name }));
  };

  it("tops Typography, sets both fonts (and the name's) in one step and goes back to the template's", () => {
    const { written, rerender } = renderStyles({
      ...STYLES,
      typography: { ...STYLES.typography, font_family: { body: "'Lato', sans-serif", headings: "'Lato', sans-serif", name: "'Lato', sans-serif" } },
    } as unknown as StyleVariables);

    expect(within(section("Font family")).getAllByRole("combobox")[0]).toHaveAccessibleName(/^Font pairing/);
    expect(screen.getByRole("combobox", { name: /^Font pairing/ })).toHaveTextContent("Template default");
    choosePairing("Inter throughout");
    const styles = written();
    expect(at(styles, "typography.font_family.body")).toBe(inter.body);
    expect(at(styles, "typography.font_family.headings")).toBe(inter.headings);
    expect(at(styles, "typography.font_family.name")).toBe(inter.headings);

    rerender(styles);
    expect(screen.getByRole("combobox", { name: /^Font pairing/ })).toHaveTextContent("Inter throughout");
    choosePairing("Template default");
    const back = written();
    expect(at(back, "typography.font_family.body")).toBe("'Lato', sans-serif");
    expect(at(back, "typography.font_family.name")).toBe("'Lato', sans-serif");
  });

  it("shows Template default for untouched fonts, even when the template's own are a pairing", () => {
    renderStyles({
      ...STYLES,
      typography: { ...STYLES.typography, font_family: { body: inter.body, headings: inter.headings } },
    } as unknown as StyleVariables);

    expect(screen.getByRole("combobox", { name: /^Font pairing/ })).toHaveTextContent("Template default");
  });

  describe("when the template is replaced from the server", () => {
    const withFonts = (font: string) =>
      ({
        ...STYLES,
        typography: { ...STYLES.typography, font_family: { body: font, headings: font } },
      }) as unknown as StyleVariables;
    const pairing = () => screen.getByRole("combobox", { name: /^Font pairing/ });

    it("keeps comparing against the opened fonts when only the styles change", () => {
      const { rerender } = renderStyles(withFonts("'Lato', sans-serif"), 0);
      expect(pairing()).toHaveTextContent("Template default");

      rerender(withFonts("Arial, sans-serif"), 0);
      expect(pairing()).toHaveTextContent("Your own fonts");
    });

    it("takes the new fonts as the template's own when the refresh key changes", () => {
      const { rerender } = renderStyles(withFonts("'Lato', sans-serif"), 0);

      rerender(withFonts("Arial, sans-serif"), 1);
      expect(pairing()).toHaveTextContent("Template default");
    });

    it("keeps the open groups and the search across a refresh", () => {
      const { rerender } = renderStyles(STYLES, 0);
      expect(group("Spacing and layout")).not.toHaveAttribute("open");
      search("accent");
      expect(screen.getByRole("searchbox", { name: "Search settings" })).toHaveValue("accent");
      expect(group("Colors")).toHaveAttribute("open");

      rerender(withFonts("Arial, sans-serif"), 1);
      expect(screen.getByRole("searchbox", { name: "Search settings" })).toHaveValue("accent");
      expect(group("Colors")).toHaveAttribute("open");
    });
  });

  it("is left out of a template with no body or heading font", () => {
    renderStyles({ typography: { font_size: { body: "11pt" } } } as unknown as StyleVariables);

    expect(screen.queryByRole("combobox", { name: /^Font pairing/ })).not.toBeInTheDocument();
  });
});

describe("DesignTab search", () => {
  it("opens and counts the group of an extra that is all the search matches", () => {
    renderStyles(STYLES);
    expect(group("Spacing and layout")).not.toHaveAttribute("open");

    search("all margins");

    expect(groupTitles()).toEqual(["Spacing and layout"]);
    expect(group("Spacing and layout")).toHaveAttribute("open");
    expect(within(group("Spacing and layout")).getByText("1", { selector: "summary > span" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "All margins" })).toBeInTheDocument();

    search("section headings");
    expect(groupTitles()).toEqual(["Colors"]);
    expect(group("Colors")).toHaveAttribute("open");
    expect(screen.getByRole("switch", { name: "Use the accent for section headings" })).toBeInTheDocument();

    search("pairing");
    expect(groupTitles()).toEqual(["Typography"]);
    expect(group("Typography")).toHaveAttribute("open");
  });

  it("filters controls across groups, opens the groups that match and closes the rest", () => {
    renderStyles(STYLES);

    search("body");
    expect(groupTitles()).toEqual(["Typography", "Colors"]);
    expect(group("Typography")).toHaveAttribute("open");
    expect(within(group("Typography")).getByText("3", { selector: "summary > span" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Body #333333" })).toBeInTheDocument();
    expect(screen.queryByRole("slider", { name: "Page title" })).not.toBeInTheDocument();

    search("margin");
    expect(groupTitles()).toEqual(["Spacing and layout"]);
    expect(group("Spacing and layout")).toHaveAttribute("open");
    expect(within(section("Page")).getByRole("slider", { name: "All margins" })).toBeInTheDocument();
    expect(within(section("Page")).getAllByRole("slider")).toHaveLength(5);
  });

  it("matches section titles, says when nothing matches, and goes back to the groups open before", () => {
    renderStyles(STYLES);

    search("font weight");
    expect(screen.getAllByRole("combobox")).toHaveLength(2);

    search("zzz");
    expect(screen.getByRole("status")).toHaveTextContent('No setting matches "zzz".');
    expect(groupTitles()).toEqual([]);

    search("");
    expect(groupTitles()).toEqual(["Typography", "Colors", "Spacing and layout"]);
    expect(group("Typography")).toHaveAttribute("open");
    expect(group("Spacing and layout")).not.toHaveAttribute("open");
  });

  it("clears on Escape", () => {
    renderStyles(STYLES);

    search("accent");
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Search settings" }), { key: "Escape" });

    expect(screen.getByRole("searchbox", { name: "Search settings" })).toHaveValue("");
    expect(groupTitles()).toHaveLength(3);
  });
});

const CV = {
  id: "cv-1",
  template_id: "t-1",
  template: { id: "t-1", name: "Classic", style_variables: STYLES },
  style_overrides: {},
} as unknown as CvWithTemplate;

function renderCv(cv: CvWithTemplate = CV) {
  const onChange = jest.fn();
  const onSave = jest.fn().mockResolvedValue(undefined);
  render(
    <ThemeProvider theme={theme}>
      <DesignTab cv={cv} onChange={onChange} onSave={onSave} />
    </ThemeProvider>
  );
  return { onChange, onSave };
}

describe("DesignTab for a CV", () => {
  it("picks the template from thumbnails, fetching the whole template by its id", async () => {
    pickerState.pages = mockTemplates = [
      { id: "t-1", name: "Classic", style_variables: STYLES },
      { id: "t-2", name: "Modern", style_variables: OTHER_STYLES },
    ];
    const { onChange } = renderCv();

    expect(screen.getByText(/based on/)).toHaveTextContent(
      "Styling this CV, based on Classic. Changes stay on this CV until you save them as a template."
    );
    const picker = screen.getByRole("radiogroup", { name: "Template" });
    expect(within(picker).getByRole("radio", { name: "Classic" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(within(picker).getByRole("radio", { name: "Modern" }));
    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          template_id: "t-2",
          template: expect.objectContaining({ style_variables: OTHER_STYLES }),
          style_overrides: {},
        })
      )
    );
  });

  it("drops a choice still loading when the checked template is clicked again, and steps the arrow keys from the pending choice", async () => {
    pickerState.pages = mockTemplates = [
      { id: "t-1", name: "Classic", style_variables: STYLES },
      { id: "t-2", name: "Modern", style_variables: OTHER_STYLES },
      { id: "t-3", name: "Compact", style_variables: STYLES },
    ];
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    mockFetchGate = (url) => (url.endsWith("/t-2") ? held : Promise.resolve());
    const { onChange } = renderCv();
    const picker = screen.getByRole("radiogroup", { name: "Template" });
    const radio = (name: string) => within(picker).getByRole("radio", { name });

    // Modern loads slowly; the checked Classic is clicked meanwhile: the CV stays on Classic.
    fireEvent.click(radio("Modern"));
    fireEvent.click(radio("Classic"));
    release();
    await act(async () => {
      await held;
    });
    expect(onChange).not.toHaveBeenCalled();

    // Arrow keys step from the choice made last, though it has not landed yet: the focus went with it.
    mockFetchGate = (url) => (url.endsWith("/t-2") ? held : Promise.resolve());
    fireEvent.click(radio("Modern"));
    radio("Modern").focus();
    fireEvent.keyDown(radio("Modern"), { key: "ArrowRight" });
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ template_id: "t-3" })));
    mockFetchGate = null;
  });

  it("moves the template choice with the arrow keys, Tab reaching only the chosen one", async () => {
    pickerState.pages = mockTemplates = [
      { id: "t-1", name: "Classic", style_variables: STYLES },
      { id: "t-2", name: "Modern", style_variables: OTHER_STYLES },
      { id: "t-3", name: "Compact", style_variables: STYLES },
    ];
    const { onChange } = renderCv();
    const picker = screen.getByRole("radiogroup", { name: "Template" });
    const radio = (name: string) => within(picker).getByRole("radio", { name });

    expect(radio("Classic")).toHaveAttribute("tabindex", "0");
    expect(radio("Modern")).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(radio("Classic"), { key: "ArrowRight" });
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ template_id: "t-2" })));
    expect(radio("Modern")).toHaveFocus();

    fireEvent.keyDown(radio("Classic"), { key: "ArrowLeft" });
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ template_id: "t-3" })));
    expect(radio("Compact")).toHaveFocus();
  });

  it("writes changes to the CV's overrides, at the template's own paths, and nothing on open", () => {
    const { onChange } = renderCv({
      ...CV,
      template: {
        id: "t-1",
        name: "ATS Corporate",
        style_variables: { colors: { theme: { primary_accent: "#0055A0" }, text: { headings: "#1A202C" } } },
      },
    } as unknown as CvWithTemplate);
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Primary accent #0055a0" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Primary accent" })).getByRole("radio", { name: "Plum" }));
    act(() => {
      jest.advanceTimersByTime(60);
    });

    const overrides = onChange.mock.calls.at(-1)?.[0].style_overrides;
    expect(at(overrides, "colors.theme.primary_accent")).toBe("#5b2a6e");
    // Not the defaults' accent, which this template does not use (and shows no control for).
    expect(at(overrides, "colors.theme.accent")).not.toBe("#5b2a6e");
    expect(screen.queryByRole("button", { name: /^Accent #/ })).not.toBeInTheDocument();
  });

  it("shows the CV's overrides over the template's values", () => {
    renderCv({ ...CV, style_overrides: { typography: { font_size: { body: "12pt" } } } } as unknown as CvWithTemplate);

    expect(within(section("Font size")).getByRole("spinbutton", { name: "Body" })).toHaveValue("12");
    expect(within(section("Font size")).getByRole("spinbutton", { name: "Page title" })).toHaveValue("24");
  });

  it("resets to the template after an inline confirm, and Keep my changes leaves the CV as it is", () => {
    const { onChange } = renderCv();
    const reset = screen.getByRole("button", { name: "Reset to Classic" });

    fireEvent.click(reset);
    let confirm = screen.getByRole("group", { name: "Reset to Classic?" });
    expect(confirm).toHaveTextContent("This CV's fonts, colors and spacing go back to Classic's. Undo brings them back.");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(within(confirm).getByRole("button", { name: "Keep my changes" }));
    expect(screen.queryByRole("group", { name: "Reset to Classic?" })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(reset);
    confirm = screen.getByRole("group", { name: "Reset to Classic?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Reset" }));
    expect(onChange).toHaveBeenLastCalledWith({ style_overrides: {} });
    expect(screen.queryByRole("group", { name: "Reset to Classic?" })).not.toBeInTheDocument();
  });
});

describe("DesignTab when the template list fails to load", () => {
  it("says so with Retry instead of dropping the picker", () => {
    pickerState.pagesError = new Error("offline");
    renderCv();

    expect(screen.getByText("Could not load the templates.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    expect(pickerState.retry).toHaveBeenCalledTimes(1);
  });
});

describe("DesignTab Save as my template", () => {
  const openCv = () => {
    const store = useDocumentEditingStore.getState();
    store.cleanupDocument("cv-1");
    store.initializeDocument("cv-1", CV as never, "cv");
    return store;
  };

  it("does not say it saved when the CV's save did not happen", async () => {
    jest.useRealTimers();
    mockDuplicateTemplate.mockResolvedValue({ data: { id: "t-2", name: "Classic (mine)", style_variables: {} } });
    mockUpdateTemplate.mockResolvedValue({});
    const store = openCv();
    // The save resolves without saving: the CV is still dirty.
    const { onSave } = renderCv();
    onSave.mockImplementation(async () => {
      store.updateDocument("cv-1", { template_id: "t-2" } as never);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockShowSnackbar).toHaveBeenLastCalledWith("Saved the template, but not this CV. Try again.", "error");
    expect(mockShowSnackbar).not.toHaveBeenCalledWith(expect.stringContaining("Saved as"), "success");
    store.cleanupDocument("cv-1");
  });

  it("says the CV changed elsewhere when its save is refused with a conflict, not that the template was not saved", async () => {
    jest.useRealTimers();
    mockDuplicateTemplate.mockResolvedValue({ data: { id: "t-2", name: "Classic (mine)", style_variables: {} } });
    mockUpdateTemplate.mockResolvedValue({});
    const store = openCv();
    const { onSave } = renderCv();
    onSave.mockImplementation(async () => {
      useDocumentEditingStore.setState((state) => {
        state.documents.get("cv-1")!.conflict = true;
      });
      throw Object.assign(new Error("This CV changed elsewhere."), { statusCode: 409 });
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockShowSnackbar).toHaveBeenLastCalledWith(
      "This CV changed elsewhere, so it did not switch to your template. Reload it first.",
      "error"
    );
    expect(mockShowSnackbar).not.toHaveBeenCalledWith("Could not save the template. Try again.", "error");
    store.cleanupDocument("cv-1");
  });

  it("says the CV was not saved when its save fails, with the template saved", async () => {
    jest.useRealTimers();
    mockDuplicateTemplate.mockResolvedValue({ data: { id: "t-2", name: "Classic (mine)", style_variables: {} } });
    mockUpdateTemplate.mockResolvedValue({});
    const store = openCv();
    const { onSave } = renderCv();
    onSave.mockImplementation(async () => {
      store.updateDocument("cv-1", { template_id: "t-2" } as never);
      throw new Error("offline");
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockShowSnackbar).toHaveBeenLastCalledWith("Saved the template, but not this CV. Try again.", "error");
    store.cleanupDocument("cv-1");
  });

  it("says the CV changed elsewhere when its save stopped on a conflict", async () => {
    jest.useRealTimers();
    mockDuplicateTemplate.mockResolvedValue({ data: { id: "t-2", name: "Classic (mine)", style_variables: {} } });
    mockUpdateTemplate.mockResolvedValue({});
    const store = openCv();
    const { onSave } = renderCv();
    onSave.mockImplementation(async () => {
      useDocumentEditingStore.setState((state) => {
        state.documents.get("cv-1")!.conflict = true;
      });
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockShowSnackbar).toHaveBeenLastCalledWith(
      "This CV changed elsewhere, so it did not switch to your template. Reload it first.",
      "error"
    );
    store.cleanupDocument("cv-1");
  });

  it("says it saved once the CV is saved", async () => {
    jest.useRealTimers();
    mockDuplicateTemplate.mockResolvedValue({ data: { id: "t-2", name: "Classic (mine)", style_variables: {} } });
    mockUpdateTemplate.mockResolvedValue({});
    const store = openCv();
    renderCv();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockShowSnackbar).toHaveBeenLastCalledWith('Saved as "Classic (mine)". This CV now uses it.', "success");
    // The lists (the paged gallery and the pickers too) learn about the new template.
    expect(revalidateTemplateLists).toHaveBeenCalled();
    store.cleanupDocument("cv-1");
  });

  it("retries a failed save with the copy it already made, without making a second one", async () => {
    jest.useRealTimers();
    const copy = { id: "t-2", name: "Classic (mine)", style_variables: {} };
    mockDuplicateTemplate.mockResolvedValue({ data: copy });
    mockUpdateTemplate.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
    const { onChange, onSave } = renderCv();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockShowSnackbar).toHaveBeenLastCalledWith("Could not save the template. Try again.", "error");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(1);
    expect(mockUpdateTemplate).toHaveBeenLastCalledWith("t-2", expect.anything());
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ template_id: "t-2" }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
