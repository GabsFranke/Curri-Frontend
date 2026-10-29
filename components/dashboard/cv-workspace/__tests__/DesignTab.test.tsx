import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DesignTab, { FONT_PAIRS } from "../DesignTab";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { StyleVariables } from "@/types/style.types";

const mockDuplicateTemplate = jest.fn();
const mockUpdateTemplate = jest.fn();
const mockShowSnackbar = jest.fn();
let mockTemplates: { id: string; name: string; style_variables: object }[] = [];

jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: mockTemplates }) }));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ duplicateTemplate: mockDuplicateTemplate, updateTemplate: mockUpdateTemplate }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/components/dashboard/templates/TemplateThumbnail", () => ({ __esModule: true, default: () => null }));

/** A template with the usual variable names. */
const STYLES = {
  typography: {
    font_family: { body: "'Helvetica Neue', Helvetica, Arial, sans-serif", headings: "Georgia, serif" },
    font_size: { body: "11pt", page_title: "24pt", section_header: "14pt" },
    line_spacing: { paragraph: "1.5" },
  },
  colors: { text: { body: "#333333", headings: "#000000" }, theme: { accent: "#2c5282" } },
  layout: {
    page: { margin_top: "15mm", margin_right: "15mm", margin_bottom: "15mm", margin_left: "15mm", allow_item_breaks: false },
    spacing: { between_sections: "24px", list_indent: "20px" },
  },
} as unknown as StyleVariables;

/** A template that names them its own way (like Corporate Creative Fusion). */
const OTHER_STYLES = {
  typography: {
    font_family: { body: "'Lato', sans-serif", headings: "'Lato', sans-serif", name: "'Playfair Display', serif" },
    font_size: { body: "16px", name: "44px", section_headers: "20px" },
    line_height: { body: 1.6 },
  },
  colors: { primary: "#0d7d7f", text_primary: "#212529", text_body: "#343a40" },
  layout: {
    page: { margin_top: "15mm", margin_right: "15mm", margin_bottom: "15mm", margin_left: "15mm", allow_item_breaks: false },
    spacing_sections: "36px",
  },
} as unknown as StyleVariables;

const at = (styles: unknown, path: string) =>
  path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], styles);

const theme = createAppTheme();

function renderStyles(styles: StyleVariables) {
  const onStylesChange = jest.fn();
  const view = render(
    <ThemeProvider theme={theme}>
      <DesignTab styles={styles} onStylesChange={onStylesChange} note="Editing Classic. Changes save as you go." />
    </ThemeProvider>
  );
  const rerender = (next: StyleVariables) =>
    view.rerender(
      <ThemeProvider theme={theme}>
        <DesignTab styles={next} onStylesChange={onStylesChange} note="Editing Classic. Changes save as you go." />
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

const slide = (name: string, value: number) =>
  fireEvent.change(screen.getByRole("slider", { name }), { target: { value } });

const chooseFonts = (label: string) => {
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /^Fonts/ }));
  fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: label }));
};

beforeEach(() => {
  jest.useFakeTimers();
  mockTemplates = [];
});
afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe("DesignTab controls", () => {
  it("shows the template's values on the sliders, in pt and mm", () => {
    renderStyles(STYLES);

    expect(screen.getByText("Editing Classic. Changes save as you go.")).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Body size" })).toHaveAttribute("aria-valuetext", "11 pt");
    expect(screen.getByRole("slider", { name: "Line height" })).toHaveAttribute("aria-valuetext", "1.50");
    expect(screen.getByRole("slider", { name: "Page margins" })).toHaveAttribute("aria-valuetext", "15 mm");
    // 24px
    expect(screen.getByRole("slider", { name: "Space between sections" })).toHaveAttribute("aria-valuetext", "18 pt");
  });

  it.each([
    ["Body size", 12, ["typography.font_size.body"], "12pt"],
    ["Name size", 30, ["typography.font_size.page_title"], "30pt"],
    ["Heading size", 13, ["typography.font_size.section_header"], "13pt"],
    ["Line height", 1.6, ["typography.line_spacing.paragraph"], "1.6"],
    [
      "Page margins",
      20,
      ["layout.page.margin_top", "layout.page.margin_right", "layout.page.margin_bottom", "layout.page.margin_left"],
      "20mm",
    ],
    ["Space between sections", 12, ["layout.spacing.between_sections"], "12pt"],
    ["Bullet indent", 18, ["layout.spacing.list_indent"], "18pt"],
  ])("%s writes %s to its variables", (name, value, paths, expected) => {
    const { written } = renderStyles(STYLES);

    slide(name, value);
    const styles = written();

    for (const path of paths) expect(at(styles, path)).toBe(expected);
  });

  it("writes the variables a template names its own way, and nothing it lacks", () => {
    const { written } = renderStyles(OTHER_STYLES);

    // 16px
    expect(screen.getByRole("slider", { name: "Body size" })).toHaveAttribute("aria-valuetext", "12 pt");
    slide("Body size", 10);
    slide("Name size", 28);
    slide("Heading size", 12);
    slide("Line height", 1.4);
    slide("Space between sections", 20);
    fireEvent.click(screen.getByRole("radio", { name: "Navy" }));
    const styles = written();

    expect(at(styles, "typography.font_size.body")).toBe("10pt");
    expect(at(styles, "typography.font_size.name")).toBe("28pt");
    expect(at(styles, "typography.font_size.section_headers")).toBe("12pt");
    // A numeric line height stays a number.
    expect(at(styles, "typography.line_height.body")).toBe(1.4);
    expect(at(styles, "layout.spacing_sections")).toBe("20pt");
    expect(at(styles, "colors.primary")).toBe("#1f3a5f");
    expect(at(styles, "typography.font_size.page_title")).toBeUndefined();
    expect(at(styles, "colors.theme")).toBeUndefined();
    // No list indent variable: no Bullet indent slider.
    expect(screen.queryByRole("slider", { name: "Bullet indent" })).not.toBeInTheDocument();
  });

  it("sets both fonts from a pairing, the heading font on the name too, and goes back to the template's", () => {
    const { written, rerender } = renderStyles(OTHER_STYLES);
    const inter = FONT_PAIRS.find((pair) => pair.id === "sans")!;

    chooseFonts("Inter throughout");
    const styles = written();
    expect(at(styles, "typography.font_family.body")).toBe(inter.body);
    expect(at(styles, "typography.font_family.headings")).toBe(inter.headings);
    expect(at(styles, "typography.font_family.name")).toBe(inter.headings);

    rerender(styles);
    expect(screen.getByRole("combobox", { name: /^Fonts/ })).toHaveTextContent("Inter throughout");
    chooseFonts("Template default");
    const back = written();
    expect(at(back, "typography.font_family.body")).toBe("'Lato', sans-serif");
    expect(at(back, "typography.font_family.headings")).toBe("'Lato', sans-serif");
  });

  it("shows Template default for untouched fonts, even when the template's fonts are a pairing", () => {
    const inter = FONT_PAIRS.find((pair) => pair.id === "sans")!;
    const styles = {
      ...STYLES,
      typography: { ...STYLES.typography, font_family: { body: inter.body, headings: inter.headings } },
    } as unknown as StyleVariables;
    renderStyles(styles);

    expect(screen.getByRole("combobox", { name: /^Fonts/ })).toHaveTextContent("Template default");
  });

  it("shows differing margins as mixed, and sets all four only when the slider moves", () => {
    const uneven = {
      ...STYLES,
      layout: { ...STYLES.layout, page: { ...(STYLES.layout.page as Record<string, unknown>), margin_left: "25mm" } },
    } as unknown as StyleVariables;
    const { onStylesChange, written, rerender } = renderStyles(uneven);
    const margins = () => screen.getByRole("slider", { name: "Page margins" });

    expect(margins()).toHaveAttribute("aria-valuetext", "Mixed");
    act(() => {
      jest.advanceTimersByTime(60);
    });
    expect(onStylesChange).not.toHaveBeenCalled();

    slide("Page margins", 18);
    const styles = written();
    for (const side of ["top", "right", "bottom", "left"]) expect(at(styles, `layout.page.margin_${side}`)).toBe("18mm");
    rerender(styles);
    expect(margins()).toHaveAttribute("aria-valuetext", "18 mm");
  });

  it("picks an accent, uses it for the headings and stops, back to the template's heading colour", () => {
    const { written, rerender } = renderStyles(STYLES);
    const headingSwitch = () => screen.getByRole("switch", { name: "Use the accent for section headings" });

    expect(screen.getByRole("radiogroup", { name: "Accent" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Navy" }));
    let styles = written();
    expect(at(styles, "colors.theme.accent")).toBe("#1f3a5f");
    expect(at(styles, "colors.text.headings")).toBe("#000000");

    rerender(styles);
    expect(screen.getByRole("radio", { name: "Navy" })).toHaveAttribute("aria-checked", "true");
    expect(headingSwitch()).not.toBeChecked();
    fireEvent.click(headingSwitch());
    styles = written();
    expect(at(styles, "colors.text.headings")).toBe("#1f3a5f");

    rerender(styles);
    expect(headingSwitch()).toBeChecked();
    // While the headings use the accent, a new accent goes to both.
    fireEvent.click(screen.getByRole("radio", { name: "Teal" }));
    styles = written();
    expect(at(styles, "colors.theme.accent")).toBe("#0f6e6e");
    expect(at(styles, "colors.text.headings")).toBe("#0f6e6e");

    rerender(styles);
    fireEvent.click(headingSwitch());
    expect(at(written(), "colors.text.headings")).toBe("#000000");
  });

  it("turns entry breaks on", () => {
    const { written } = renderStyles(STYLES);

    fireEvent.click(screen.getByRole("switch", { name: "Let entries break across pages" }));

    expect(at(written(), "layout.page.allow_item_breaks")).toBe(true);
  });

  it("lists the template's variables, searchable, each editable in place", () => {
    const { written } = renderStyles(STYLES);

    fireEvent.change(screen.getByRole("textbox", { name: "Search variables" }), { target: { value: "accent" } });
    const field = screen.getByDisplayValue("#2c5282");
    expect(screen.queryByDisplayValue("11pt")).not.toBeInTheDocument();

    fireEvent.change(field, { target: { value: "#123456" } });
    fireEvent.blur(field);

    expect(at(written(), "colors.theme.accent")).toBe("#123456");
  });

  it("keeps the focus in a variable's field after Enter applies it", () => {
    const { written, rerender } = renderStyles(STYLES);
    const field = screen.getByDisplayValue("#2c5282");
    field.focus();

    fireEvent.change(field, { target: { value: "#123456" } });
    fireEvent.keyDown(field, { key: "Enter" });
    rerender(written());

    expect(screen.getByDisplayValue("#123456")).toBe(field);
    expect(field).toHaveFocus();
  });

  it("shows a value that changed elsewhere (an undo) in its field", () => {
    const { rerender } = renderStyles(STYLES);
    const field = screen.getByDisplayValue("11pt");

    rerender({ ...STYLES, typography: { ...STYLES.typography, font_size: { ...(STYLES.typography.font_size as Record<string, unknown>), body: "12pt" } } } as StyleVariables);

    expect(field).toHaveValue("12pt");
  });

  it("leaves Reset to the template workspace's toolbar, and offers no Save as my template", () => {
    renderStyles(STYLES);

    expect(screen.queryByRole("button", { name: /Reset/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save as my template" })).not.toBeInTheDocument();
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
  it("picks the template from thumbnails and resets to it", () => {
    mockTemplates = [
      { id: "t-1", name: "Classic", style_variables: STYLES },
      { id: "t-2", name: "Modern", style_variables: OTHER_STYLES },
    ];
    const { onChange } = renderCv();

    expect(screen.getByText(/based on/)).toHaveTextContent(
      "Styling this CV, based on Classic. Changes stay on this CV until you save them as a template."
    );
    const group = screen.getByRole("radiogroup", { name: "Template" });
    expect(within(group).getByRole("radio", { name: "Classic" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(within(group).getByRole("radio", { name: "Modern" }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ template_id: "t-2", style_overrides: {} })
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset to Classic" }));
    expect(onChange).toHaveBeenLastCalledWith({ style_overrides: {} });
  });

  it("moves the template choice with the arrow keys, Tab reaching only the chosen one", () => {
    mockTemplates = [
      { id: "t-1", name: "Classic", style_variables: STYLES },
      { id: "t-2", name: "Modern", style_variables: OTHER_STYLES },
      { id: "t-3", name: "Compact", style_variables: STYLES },
    ];
    const { onChange } = renderCv();
    const group = screen.getByRole("radiogroup", { name: "Template" });
    const radio = (name: string) => within(group).getByRole("radio", { name });

    expect(radio("Classic")).toHaveAttribute("tabindex", "0");
    expect(radio("Modern")).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(radio("Classic"), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ template_id: "t-2" }));
    expect(radio("Modern")).toHaveFocus();

    fireEvent.keyDown(radio("Classic"), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ template_id: "t-3" }));
    expect(radio("Compact")).toHaveFocus();
  });

  it("writes the CV's template's own accent variable, not the defaults' one", () => {
    const { onChange } = renderCv({
      ...CV,
      template: {
        id: "t-1",
        name: "ATS Corporate",
        style_variables: { colors: { theme: { primary_accent: "#0055A0" }, text: { headings: "#1A202C" } } },
      },
    } as unknown as CvWithTemplate);

    fireEvent.click(screen.getByRole("radio", { name: "Plum" }));
    act(() => {
      jest.advanceTimersByTime(60);
    });

    const overrides = onChange.mock.calls.at(-1)?.[0].style_overrides;
    expect(at(overrides, "colors.theme.primary_accent")).toBe("#5b2a6e");
    expect(at(overrides, "colors.theme.accent")).not.toBe("#5b2a6e");
  });
});

describe("DesignTab Save as my template", () => {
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
