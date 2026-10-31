import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useUiStore } from "@/store/uiStore";
import CollectionLayout from "@/components/ui/patterns/CollectionLayout";
import { BulkActionBar } from "@/components/dashboard/cv-gallery/CVBulkActionBar";
import MobileCreateButton from "../MobileCreateButton";

let mockPathname = "/dashboard/my-cvs";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

const renderButton = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <MobileCreateButton />
    </ThemeProvider>
  );

beforeEach(() => {
  mockPathname = "/dashboard/my-cvs";
  useUiStore.setState({ isChatDrawerOpen: false, bulkBarCount: 0 });
});

describe("MobileCreateButton", () => {
  it("opens a menu of New CV and New template links", async () => {
    renderButton();

    const button = screen.getByRole("button", { name: "Create" });
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    expect(button).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getAllByRole("menuitem").map((item) => [item.textContent, item.getAttribute("href")])
    ).toEqual([
      ["New CV", "/dashboard/my-cvs/new"],
      ["New template", "/dashboard/cv-templates/new"],
    ]);
  });

  it("gives focus back to the button on Escape", async () => {
    renderButton();

    const button = screen.getByRole("button", { name: "Create" });
    button.focus();
    fireEvent.click(button);
    const menu = await screen.findByRole("menu");

    fireEvent.keyDown(menu, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("shows on a collection page", () => {
    mockPathname = "/dashboard/jobs-for-you";
    renderButton();

    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });

  it.each([
    ["a CV workspace", "/dashboard/my-cvs/cv-1"],
    ["a template workspace", "/dashboard/cv-templates/tpl-1"],
    ["the New CV page", "/dashboard/my-cvs/new"],
    ["the New template page", "/dashboard/cv-templates/new"],
  ])("is hidden on %s", (_name, pathname) => {
    mockPathname = pathname;
    renderButton();

    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();
  });

  it("hides while the chat sheet is open and comes back when it closes", () => {
    renderButton();
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();

    act(() => useUiStore.setState({ isChatDrawerOpen: true }));
    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();

    act(() => useUiStore.setState({ isChatDrawerOpen: false }));
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
  });

  describe("with a bulk action bar", () => {
    const renderWith = (bar: React.ReactNode) =>
      render(
        <ThemeProvider theme={createAppTheme()}>
          <MobileCreateButton />
          {bar}
        </ThemeProvider>
      );

    it("steps aside while the selection bar of CVs and Applications is on screen", () => {
      const view = renderWith(
        <BulkActionBar label="Selected CVs" count={2} disabled={false} onClear={jest.fn()}>
          <button>Archive</button>
        </BulkActionBar>
      );
      expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();

      view.rerender(
        <ThemeProvider theme={createAppTheme()}>
          <MobileCreateButton />
        </ThemeProvider>
      );
      expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
    });

    it("steps aside while a collection page has items selected", () => {
      const collection = (selectedCount: number) => (
        <ThemeProvider theme={createAppTheme()}>
          <MobileCreateButton />
          <CollectionLayout header={null} selectedCount={selectedCount} bulkActions={<button>Delete</button>}>
            {null}
          </CollectionLayout>
        </ThemeProvider>
      );
      const view = render(collection(1));
      expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();

      view.rerender(collection(0));
      expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
    });

    it("counts every bar on screen", () => {
      renderWith(
        <>
          <BulkActionBar label="Selected CVs" count={1} disabled={false} onClear={jest.fn()}>
            <span />
          </BulkActionBar>
          <BulkActionBar label="Selected applications" count={1} disabled={false} onClear={jest.fn()}>
            <span />
          </BulkActionBar>
        </>
      );

      expect(useUiStore.getState().bulkBarCount).toBe(2);
    });
  });
});
