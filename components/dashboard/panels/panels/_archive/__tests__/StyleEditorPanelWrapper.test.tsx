import React from "react";
import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import StyleEditorPanelWrapper from "../panels/StyleEditorPanelWrapper";
import {
  APPLICATIONS_PATH,
  MY_CVS_PATH,
  cvPath,
} from "@/components/dashboard/cv-management/cvRoutes";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";

jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));

jest.mock("@/hooks/useEditingData", () => ({
  useEditingData: () => ({ document: { id: "cv-1" }, error: null }),
}));

jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({ templates: [], isLoading: false }),
  useTemplateStyles: () => ({ styles: [], isLoading: false }),
}));

jest.mock("../panels/StyleEditorPanel", () => ({
  __esModule: true,
  default: () => <div data-testid="style-editor" />,
}));

const OPEN_A_CV = "Open a CV or Template to edit its style.";

beforeEach(() => {
  useActiveDocumentStore.setState({ activeDocument: { id: "cv-1", type: "cv" } });
});

describe("StyleEditorPanelWrapper", () => {
  it.each([
    ["the All CVs gallery", MY_CVS_PATH],
    ["the Applications page", APPLICATIONS_PATH],
  ])("asks to open a CV on %s, even with a last focused CV", (_label, path) => {
    (usePathname as jest.Mock).mockReturnValue(path);

    render(<StyleEditorPanelWrapper />);

    expect(screen.getByText(OPEN_A_CV)).toBeInTheDocument();
    expect(screen.queryByTestId("style-editor")).not.toBeInTheDocument();
  });

  it("edits the open CV on its tab", () => {
    (usePathname as jest.Mock).mockReturnValue(cvPath("cv-1"));

    render(<StyleEditorPanelWrapper />);

    expect(screen.getByTestId("style-editor")).toBeInTheDocument();
    expect(screen.queryByText(OPEN_A_CV)).not.toBeInTheDocument();
  });
});
