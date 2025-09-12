import { renderHook, waitFor } from "@testing-library/react";
import { useCvData } from "../useCvData";
import { useApiClient } from "../useApiClient";
import { useSnackbar } from "../useSnackbar";
import { useCvActions } from "../useCvActions";

// Mock dependencies
jest.mock("../useApiClient");
jest.mock("../useSnackbar");
jest.mock("../useCvActions");
jest.mock("swr");

const mockUseApiClient = useApiClient as jest.MockedFunction<
  typeof useApiClient
>;
const mockUseSnackbar = useSnackbar as jest.MockedFunction<typeof useSnackbar>;
const mockUseCvActions = useCvActions as jest.MockedFunction<
  typeof useCvActions
>;

describe("useCvData", () => {
  const mockUpdateCvMetadata = jest.fn();
  const mockUpdateCvCustomization = jest.fn();
  const mockShowSnackbar = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseApiClient.mockReturnValue({
      updateCvMetadata: mockUpdateCvMetadata,
      updateCvCustomization: mockUpdateCvCustomization,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    mockUseSnackbar.mockReturnValue({
      showSnackbar: mockShowSnackbar,
    });

    mockUseCvActions.mockReturnValue({
      finalizeCv: jest.fn(),
      downloadCv: jest.fn(),
      toggleFavorite: jest.fn(),
      duplicateCv: jest.fn(),
      archiveCv: jest.fn(),
      deleteCv: jest.fn(),
    });

    // Mock SWR
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("swr").default.mockReturnValue({
      data: {
        id: "test-cv-id",
        template_id: "old-template-id",
        style_overrides: { color: "blue" },
        section_visibility: { experience: true },
        preview_content: { name: "John Doe" },
      },
      error: null,
      isLoading: false,
      mutate: jest.fn().mockResolvedValue(undefined),
    });
  });

  describe("updateCvData", () => {
    it("should call updateCvCustomization when template_id is updated", async () => {
      const { result } = renderHook(() => useCvData("test-cv-id"));

      await waitFor(() => {
        expect(result.current.cvData).toBeTruthy();
      });

      // Test template update
      const updates = {
        template_id: "new-template-id",
        style_overrides: {
          colors: {
            primary: "red",
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
        section_visibility: { experience: false },
      };

      await result.current.updateCvData(updates);

      expect(mockUpdateCvCustomization).toHaveBeenCalledWith("test-cv-id", {
        template_id: "new-template-id",
        style_overrides: {
          colors: {
            primary: "red",
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
        section_visibility: { experience: false },
      });
      // Verify status was updated to DRAFT for customization changes
      expect(mockUpdateCvMetadata).toHaveBeenCalledWith("test-cv-id", {
        status: "DRAFT",
      });
    });

    it("should call updateCvMetadata when general metadata is updated", async () => {
      const { result } = renderHook(() => useCvData("test-cv-id"));

      await waitFor(() => {
        expect(result.current.cvData).toBeTruthy();
      });

      // Test metadata update
      const updates = {
        cv_name: "Updated CV Name",
        is_favorite: true,
        preview_content: { name: "Jane Doe" },
      };

      await result.current.updateCvData(updates);

      expect(mockUpdateCvMetadata).toHaveBeenCalledWith("test-cv-id", {
        cv_name: "Updated CV Name",
        is_favorite: true,
        preview_content: { name: "Jane Doe" },
      });
      expect(mockUpdateCvCustomization).not.toHaveBeenCalled();
    });

    it("should call both APIs when both customization and metadata are updated", async () => {
      const { result } = renderHook(() => useCvData("test-cv-id"));

      await waitFor(() => {
        expect(result.current.cvData).toBeTruthy();
      });

      // Test combined update
      const updates = {
        template_id: "new-template-id",
        style_overrides: {
          colors: {
            primary: "green",
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
        cv_name: "Combined Update CV",
        is_favorite: true,
      };

      await result.current.updateCvData(updates);

      expect(mockUpdateCvCustomization).toHaveBeenCalledWith("test-cv-id", {
        template_id: "new-template-id",
        style_overrides: {
          colors: {
            primary: "green",
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
        section_visibility: undefined,
      });

      // Verify both API calls were made to updateCvMetadata:
      // 1. For status update (due to customization changes)
      // 2. For general metadata update
      expect(mockUpdateCvMetadata).toHaveBeenNthCalledWith(1, "test-cv-id", {
        status: "DRAFT",
      });
      expect(mockUpdateCvMetadata).toHaveBeenNthCalledWith(2, "test-cv-id", {
        cv_name: "Combined Update CV",
        is_favorite: true,
        preview_content: undefined,
      });
    });

    it("should update CV status to DRAFT when customization changes are made", async () => {
      const { result } = renderHook(() => useCvData("test-cv-id"));

      await waitFor(() => {
        expect(result.current.cvData).toBeTruthy();
      });

      // Test template update also updates status
      const updates = {
        template_id: "new-template-id",
        style_overrides: {
          colors: {
            primary: "blue",
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      };

      await result.current.updateCvData(updates);

      // Verify customization API was called
      expect(mockUpdateCvCustomization).toHaveBeenCalledWith("test-cv-id", {
        template_id: "new-template-id",
        style_overrides: {
          colors: {
            primary: "blue",
          },
        },
        section_visibility: undefined,
      });

      // Verify status was updated to DRAFT
      expect(mockUpdateCvMetadata).toHaveBeenCalledWith("test-cv-id", {
        status: "DRAFT",
      });
    });

    it("should handle API errors gracefully", async () => {
      const { result } = renderHook(() => useCvData("test-cv-id"));

      await waitFor(() => {
        expect(result.current.cvData).toBeTruthy();
      });

      // Mock API error
      mockUpdateCvCustomization.mockRejectedValueOnce(new Error("API Error"));

      const updates = {
        template_id: "new-template-id",
      };

      await expect(result.current.updateCvData(updates)).rejects.toThrow();
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        "Failed to update CV data",
        "error"
      );
    });
  });
});
