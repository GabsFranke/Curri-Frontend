import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CVWorkspaceToolbar, { type CVWorkspaceToolbarProps } from "../CVWorkspaceToolbar";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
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

const renderToolbar = (keywordCoverage?: CVWorkspaceToolbarProps["keywordCoverage"]) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <CVWorkspaceToolbar {...props(keywordCoverage)} />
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
