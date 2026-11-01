import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DetailPanel, { DetailPanelHeader, DetailSection, type DetailPanelProps } from "../DetailPanel";

const theme = createAppTheme();

const renderPanel = (props: Partial<DetailPanelProps> = {}) => {
  const onClose = jest.fn();
  const element = (changes: Partial<DetailPanelProps> = {}) => (
    <ThemeProvider theme={theme}>
      <DetailPanel
        open
        onClose={onClose}
        labelledBy="panel-title"
        header={
          <DetailPanelHeader
            titleId="panel-title"
            title="Frontend Engineer"
            subtitle="Stripe"
            closeLabel="Close details"
            onClose={onClose}
          />
        }
        {...props}
        {...changes}
      >
        <DetailSection title="Notes">Some notes</DetailSection>
      </DetailPanel>
    </ThemeProvider>
  );
  const view = render(element());
  return { onClose, rerender: (changes: Partial<DetailPanelProps>) => view.rerender(element(changes)) };
};

describe("DetailPanel", () => {
  it("is a dialog named by its header title, with a region for the body and a heading per section", () => {
    renderPanel();

    const dialog = screen.getByRole("dialog", { name: "Frontend Engineer" });
    expect(within(dialog).getByRole("region", { name: "Frontend Engineer" })).toBeInTheDocument();
    expect(within(dialog).getByRole("region", { name: "Notes" })).toHaveTextContent("Some notes");
    expect(within(dialog).getByRole("heading", { level: 3, name: "Notes" })).toBeInTheDocument();
  });

  it("is named by its label while it has no title", () => {
    renderPanel({
      labelledBy: undefined,
      label: "Application details",
      header: <DetailPanelHeader title="Application" closeLabel="Close details" onClose={jest.fn()} />,
    });

    expect(screen.getByRole("dialog", { name: "Application details" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Application details" })).toBeInTheDocument();
  });

  it("closes from the header's Close button, Escape and a click on the dimmed page", () => {
    const { onClose } = renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);

    const backdrop = document.querySelector(".MuiBackdrop-root") as HTMLElement;
    expect(backdrop).not.toHaveClass("MuiBackdrop-invisible");
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("gives the body focus when it opens, so the keyboard scrolls it", () => {
    renderPanel();

    expect(screen.getByRole("region", { name: "Frontend Engineer" })).toHaveFocus();
  });

  it("gives the body focus again when it is reopened", () => {
    const { rerender } = renderPanel();
    rerender({ open: false });
    screen.getByRole("button", { name: "Close details", hidden: true }).focus();

    rerender({ open: true });

    expect(screen.getByRole("region", { name: "Frontend Engineer" })).toHaveFocus();
  });

  it("scrolls the body back to its top when the content key changes, and not otherwise", () => {
    const { rerender } = renderPanel({ contentKey: "a" });
    const body = screen.getByRole("region", { name: "Frontend Engineer" });

    body.scrollTop = 120;
    rerender({ contentKey: "a" });
    expect(body.scrollTop).toBe(120);

    rerender({ contentKey: "b" });
    expect(body.scrollTop).toBe(0);
  });

  it("shows its fixed rows: the row before the actions, the actions, the loading line and the footer", () => {
    renderPanel({
      beforeActions: <div>Stack bar</div>,
      actions: <button type="button">Apply</button>,
      loading: true,
      footer: <button type="button">Save</button>,
    });

    const dialog = screen.getByRole("dialog");
    const body = within(dialog).getByRole("region", { name: "Frontend Engineer" });
    expect(within(dialog).getByText("Stack bar")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Apply" })).toBeInTheDocument();
    expect(within(dialog).getByRole("progressbar", { name: "Loading" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeInTheDocument();
    // Only the body scrolls: the rows are outside it.
    ["Stack bar", "Apply", "Save"].forEach((text) => expect(body).not.toContainElement(within(dialog).getByText(text)));
  });

  it("names the loading line by its loading label", () => {
    renderPanel({ loading: true, loadingLabel: "Loading the full posting" });

    expect(screen.getByRole("progressbar", { name: "Loading the full posting" })).toBeInTheDocument();
  });

  it("leaves out the rows it is not given", () => {
    renderPanel();

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("lets the page move focus to a section's heading", () => {
    const headingRef = React.createRef<HTMLHeadingElement>();
    render(
      <ThemeProvider theme={theme}>
        <DetailSection title="Description" headingRef={headingRef} headingTabIndex={-1}>
          Text
        </DetailSection>
      </ThemeProvider>
    );

    headingRef.current?.focus();

    expect(screen.getByRole("heading", { level: 3, name: "Description" })).toHaveFocus();
  });

  it("shows an aside at the right of a section's heading", () => {
    render(
      <ThemeProvider theme={theme}>
        <DetailSection title="Description" aside={<button type="button">Edit</button>}>
          Text
        </DetailSection>
      </ThemeProvider>
    );

    expect(within(screen.getByRole("region", { name: "Description" })).getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });
});
