import { act, renderHook } from "@testing-library/react";
import { useTemplateActions } from "../useTemplateActions";
import { ApiError } from "@/lib/api/client";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useUiStore } from "@/store/uiStore";

const mockPush = jest.fn();
const mockApi = {
  deleteTemplate: jest.fn(),
  duplicateTemplate: jest.fn(),
};

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));

const snackbar = () => useUiStore.getState().snackbar;

beforeEach(() => {
  jest.clearAllMocks();
  useActiveDocumentStore.setState({ activeDocument: { id: "tpl-mine", type: "template" } });
});

describe("useTemplateActions.deleteTemplate", () => {
  it("leaves for the gallery only once the template is gone", async () => {
    let finish!: () => void;
    mockApi.deleteTemplate.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useTemplateActions());

    let done!: Promise<void>;
    act(() => {
      done = result.current.deleteTemplate("tpl-mine");
    });
    expect(mockPush).not.toHaveBeenCalled();
    expect(useActiveDocumentStore.getState().activeDocument).not.toBeNull();

    await act(async () => {
      finish();
      await done;
    });
    expect(mockApi.deleteTemplate).toHaveBeenCalledWith("tpl-mine");
    expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates");
    expect(useActiveDocumentStore.getState().activeDocument).toBeNull();
    expect(snackbar()).toEqual(expect.objectContaining({ message: "Template deleted successfully", severity: "success" }));
  });

  it("stays and shows the server's reason when the delete is refused", async () => {
    mockApi.deleteTemplate.mockRejectedValue(
      new ApiError("Cannot delete template that is being used by CVs", 400, {
        message: "Cannot delete template that is being used by CVs",
      })
    );
    const { result } = renderHook(() => useTemplateActions());

    await act(async () => {
      await expect(result.current.deleteTemplate("tpl-mine")).rejects.toThrow();
    });
    expect(mockPush).not.toHaveBeenCalled();
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "tpl-mine", type: "template" });
    expect(snackbar()).toEqual(
      expect.objectContaining({ message: "Cannot delete template that is being used by CVs", severity: "error" })
    );
  });

  it("falls back to a plain message when the server gave no reason", async () => {
    mockApi.deleteTemplate.mockRejectedValue(new ApiError("Network Error: No response received", 503));
    const { result } = renderHook(() => useTemplateActions());

    await act(async () => {
      await expect(result.current.deleteTemplate("tpl-mine")).rejects.toThrow();
    });
    expect(snackbar()).toEqual(expect.objectContaining({ message: "Failed to delete template", severity: "error" }));
  });
});
