import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CVPreviewToolbar from "../CVPreviewToolbar";
import { CvStatus, CvWithTemplate } from "../types/cv.types";
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import { StyleVariables } from "@/types/style.types";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";

// Mock the document editing store
const mockUseDocumentEditingStore = jest.fn();
jest.mock("@/store/documentEditingStore/documentEditingStore", () => ({
  useDocumentEditingStore: (selector: unknown) =>
    mockUseDocumentEditingStore(selector),
}));

// Mock the CV preview store
jest.mock("@/store/cvPreview/CVPreviewProvider", () => ({
  useCVPreviewStore: jest.fn(),
  useCVPreviewStoreInstance: jest.fn(),
  CVPreviewProvider: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const mockStyleVariables: StyleVariables = {
  typography: {
    fontFamily: "Arial",
    fontSize: "14px",
  },
  colors: {
    primary: "#000000",
    secondary: "#666666",
  },
  layout: {
    margin: "20px",
    padding: "10px",
  },
};

const mockCvData: CvWithTemplate = {
  id: "test-cv-id",
  cv_name: "Test CV",
  status: CvStatus.PREVIEW_READY,
  is_favorite: false,
  auth0_user_id: "test-user",
  created_at: new Date(),
  updated_at: new Date(),
  template_id: "test-template",
  preview_content: {},
  section_metadata: {},
  style_overrides: {},
  section_visibility: {},
  template: {
    id: "test-template",
    name: "Test Template",
    html_template: "<div>Test</div>",
    base_css: "body { margin: 0; }",
    style_variables: mockStyleVariables,
  },
};

const theme = createTheme();

const mockDomainActions: CVPreviewDomainActions = {
  onFinalize: jest.fn(),
  onDownload: jest.fn(),
  onToggleFavorite: jest.fn(),
  onDuplicate: jest.fn(),
  onArchive: jest.fn(),
  onDelete: jest.fn(),
  onSave: jest.fn(),
};

describe("CVPreviewToolbar", () => {
  const mockUndo = jest.fn();
  const mockRedo = jest.fn();
  const mockReset = jest.fn();
  const mockCancelEdit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    // Mock store instance
    const mockStoreInstance = {
      getState: () => ({
        setZoom: jest.fn(),
        zoomIn: jest.fn(),
        zoomOut: jest.fn(),
        resetZoom: jest.fn(),
        nextPage: jest.fn(),
        prevPage: jest.fn(),
        togglePageBreaks: jest.fn(),
        toggleInlineEdit: jest.fn(),
        finalize: jest.fn(),
        download: jest.fn(),
        toggleFavorite: jest.fn(),
        duplicate: jest.fn(),
        archive: jest.fn(),
        delete: jest.fn(),
      }),
    };

    const { useCVPreviewStoreInstance, useCVPreviewStore } = jest.requireMock(
      "@/store/cvPreview/CVPreviewProvider"
    );
    useCVPreviewStoreInstance.mockReturnValue(mockStoreInstance);
    useCVPreviewStore.mockReturnValue(true);

    // Mock document editing store
    mockUseDocumentEditingStore.mockImplementation((selector) => {
      if (typeof selector === "function") {
        const mockState = {
          undo: mockUndo,
          redo: mockRedo,
          reset: mockReset,
          cancelEdit: mockCancelEdit,
          canUndo: jest.fn(() => false),
          canRedo: jest.fn(() => false),
          getInlineEditState: jest.fn(() => ({
            isEditingMode: false,
            currentEditElement: null,
          })),
          getDocumentState: jest.fn(() => ({ isDirty: false })),
        };
        return selector(mockState);
      }
      // Return the mock actions directly when no selector is provided
      return {
        undo: mockUndo,
        redo: mockRedo,
        reset: mockReset,
        cancelEdit: mockCancelEdit,
      };
    });
  });

  const renderComponent = (
    canUndo = false,
    canRedo = false,
    canReset = false
  ) => {
    mockUseDocumentEditingStore.mockImplementation((selector) => {
      if (typeof selector === "function") {
        const mockState = {
          undo: mockUndo,
          redo: mockRedo,
          reset: mockReset,
          cancelEdit: mockCancelEdit,
          canUndo: jest.fn(() => canUndo),
          canRedo: jest.fn(() => canRedo),
          getInlineEditState: jest.fn(() => ({
            isEditingMode: false,
            currentEditElement: null,
          })),
          getDocumentState: jest.fn(() => ({ isDirty: canReset })),
        };
        return selector(mockState);
      }

      // Return the mock actions directly when no selector is provided
      if (!selector) {
        return {
          undo: mockUndo,
          redo: mockRedo,
          reset: mockReset,
          cancelEdit: mockCancelEdit,
        };
      }

      // Mock the selectors based on the test parameters
      if (selector && selector.toString().includes("selectCanUndo"))
        return canUndo;
      if (selector && selector.toString().includes("selectCanRedo"))
        return canRedo;
      if (selector && selector.toString().includes("selectCanReset"))
        return canReset;

      return false;
    });

    return render(
      <ThemeProvider theme={theme}>
        <CVPreviewProvider
          config={{
            storeId: "test-store",
            domainActions: mockDomainActions,
          }}
        >
          <CVPreviewToolbar cvData={mockCvData} />
        </CVPreviewProvider>
      </ThemeProvider>
    );
  };

  it("renders undo/redo/reset buttons", () => {
    renderComponent();

    expect(screen.getByLabelText(/undo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/redo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/reset all changes/i)).toBeInTheDocument();
  });

  it("disables buttons when actions are not available", () => {
    renderComponent(false, false, false);

    expect(screen.getByLabelText(/undo/i)).toBeDisabled();
    expect(screen.getByLabelText(/redo/i)).toBeDisabled();
    expect(screen.getByLabelText(/reset all changes/i)).toBeDisabled();
  });

  it("enables buttons when actions are available", () => {
    renderComponent(true, true, true);

    expect(screen.getByLabelText(/undo/i)).not.toBeDisabled();
    expect(screen.getByLabelText(/redo/i)).not.toBeDisabled();
    expect(screen.getByLabelText(/reset all changes/i)).not.toBeDisabled();
  });

  it("calls undo action when undo button is clicked", () => {
    renderComponent(true, false, false);

    fireEvent.click(screen.getByLabelText(/undo/i));

    expect(mockCancelEdit).toHaveBeenCalledWith("test-cv-id");
    expect(mockUndo).toHaveBeenCalledWith("test-cv-id");
  });

  it("calls redo action when redo button is clicked", () => {
    renderComponent(false, true, false);

    fireEvent.click(screen.getByLabelText(/redo/i));

    expect(mockCancelEdit).toHaveBeenCalledWith("test-cv-id");
    expect(mockRedo).toHaveBeenCalledWith("test-cv-id");
  });

  it("shows confirmation dialog when reset button is clicked", async () => {
    renderComponent(false, false, true);

    fireEvent.click(screen.getByLabelText(/reset all changes/i));

    await waitFor(() => {
      expect(screen.getByText("Reset All Changes")).toBeInTheDocument();
      expect(
        screen.getByText(/are you sure you want to reset all changes/i)
      ).toBeInTheDocument();
    });
  });

  it("calls reset action when reset is confirmed", async () => {
    renderComponent(false, false, true);

    // Click reset button
    fireEvent.click(screen.getByLabelText(/reset all changes/i));

    // Wait for dialog and confirm
    await waitFor(() => {
      expect(screen.getByText("Reset All Changes")).toBeInTheDocument();
    });

    // Click the confirmation button in the dialog
    const confirmButton = screen.getByRole("button", {
      name: /Confirm/i,
    });
    fireEvent.click(confirmButton);

    // The cancelEdit and reset calls should happen after the dialog confirmation
    expect(mockCancelEdit).toHaveBeenCalled();
    expect(mockReset).toHaveBeenCalled();
  });

  it("does not render history buttons when cvData is not provided", () => {
    render(
      <ThemeProvider theme={theme}>
        <CVPreviewProvider
          config={{
            storeId: "test-store",
            domainActions: mockDomainActions,
          }}
        >
          <CVPreviewToolbar />
        </CVPreviewProvider>
      </ThemeProvider>
    );

    expect(screen.queryByLabelText(/undo/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/redo/i)).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/reset all changes/i)
    ).not.toBeInTheDocument();
  });
});
