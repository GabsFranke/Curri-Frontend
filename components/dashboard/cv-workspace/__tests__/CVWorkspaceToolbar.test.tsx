import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CVWorkspaceToolbar, { type CVWorkspaceToolbarProps } from "../CVWorkspaceToolbar";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/store/cvPreview/CVPreviewProvider", () => ({
  useCVPreviewStore: () => 1,
  useCVPreviewStoreInstance: () => ({ getState: () => ({}) }),
}));

const props = (keywordCoverage?: CVWorkspaceToolbarProps["keywordCoverage"]): CVWorkspaceToolbarProps => ({
  cvData: { id: "cv-1", cv_name: "Frontend CV", status: "DRAFT" } as unknown as CvWithTemplate,
  onEditModeCancel: jest.fn(),
  onReload: jest.fn(),
  onReset: jest.fn(),
  saveStatus: "saved",
  onRetrySave: jest.fn(),
  pendingChanges: 0,
  onAcceptAll: jest.fn(),
  keywordCoverage,
});

const renderToolbar = (
  keywordCoverage?: CVWorkspaceToolbarProps["keywordCoverage"],
  overrides: Partial<CVWorkspaceToolbarProps> = {}
) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <CVWorkspaceToolbar {...props(keywordCoverage)} {...overrides} />
    </ThemeProvider>
  );

describe("CVWorkspaceToolbar keywords chip", () => {
  it("shows how many of the posting's keywords the CV holds", () => {
    renderToolbar({ matched: 7, total: 9 });
    expect(screen.getByText("Keywords 7/9")).toBeInTheDocument();
  });

  it.each([[undefined], [null], [{ matched: 0, total: 0 }]])("shows no chip for %p", (coverage) => {
    renderToolbar(coverage);
    expect(screen.queryByText(/Keywords/)).not.toBeInTheDocument();
  });
});

describe("CVWorkspaceToolbar while Curri writes the CV", () => {
  it("says Curri is writing in place of the save status", () => {
    renderToolbar(undefined, { writing: true, saveStatus: "failed" });
    expect(screen.getByRole("status")).toHaveTextContent("Curri is writing");
    expect(screen.getByRole("status")).not.toHaveTextContent("Not saved");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("says Changed elsewhere, with Reload, even while Curri writes", () => {
    renderToolbar(undefined, { writing: true, saveStatus: "conflict" });
    expect(screen.getByRole("status")).toHaveTextContent("Changed elsewhere");
    expect(screen.getByRole("status")).not.toHaveTextContent("Curri is writing");
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
  });

  it("shows the save status again once Curri is done", () => {
    renderToolbar(undefined, { writing: false });
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(screen.getByRole("status")).not.toHaveTextContent("Curri is writing");
  });
});

describe("CVWorkspaceToolbar Apply and track", () => {
  beforeEach(() => mockPush.mockClear());

  it("offers nothing unless a run wrote the CV", () => {
    renderToolbar();
    expect(screen.queryByRole("button", { name: /Apply and track|Tracked in Applications/ })).not.toBeInTheDocument();
  });

  it("is an outlined button beside Finalize that adds the application", () => {
    const onApply = jest.fn();
    renderToolbar(undefined, { applyAndTrack: { tracked: false, busy: false, onApply } });
    const button = screen.getByRole("button", { name: "Apply and track" });
    expect(button).toHaveClass("MuiButton-outlined");
    // Wrapped in a span, so its tooltip still works while it is disabled.
    expect(button.parentElement!.tagName).toBe("SPAN");
    // Finalize sits in a wrapper that anchors its photo confirm.
    expect(button.parentElement!.nextElementSibling).toBe(screen.getByRole("button", { name: "Finalize and PDF" }).parentElement);
    fireEvent.click(button);
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("waits while the application is on its way", () => {
    renderToolbar(undefined, { applyAndTrack: { tracked: false, busy: true, onApply: jest.fn() } });
    expect(screen.getByRole("button", { name: "Apply and track" })).toBeDisabled();
  });

  it("once the CV has an application, says so and opens Applications", () => {
    const onApply = jest.fn();
    renderToolbar(undefined, { applyAndTrack: { tracked: true, busy: false, onApply } });
    fireEvent.click(screen.getByRole("button", { name: "Tracked in Applications" }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/applications?cv=cv-1");
    expect(onApply).not.toHaveBeenCalled();
  });
});
