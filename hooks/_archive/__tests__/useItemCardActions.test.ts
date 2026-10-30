import { renderHook } from "@testing-library/react";
import {
  useItemCardActions,
  UseItemCardActionsProps,
} from "../useItemCardActions";

// Mock icons - they don't need to render in tests
jest.mock("@mui/icons-material/Edit", () => "EditIcon");
jest.mock("@mui/icons-material/Delete", () => "DeleteIcon");
jest.mock("@mui/icons-material/Autorenew", () => "AutorenewIcon");
jest.mock(
  "@mui/icons-material/CheckCircleOutline",
  () => "CheckCircleOutlineIcon"
);
jest.mock("@mui/icons-material/CancelOutlined", () => "CancelOutlinedIcon");

describe("useItemCardActions", () => {
  const mockItem = { id: "test-item-1" };
  const mockOnEdit = jest.fn();
  const mockOnDelete = jest.fn();
  const mockOnAiSync = jest.fn();
  const mockOnAccept = jest.fn();
  const mockOnDiscard = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("normal state (non-suggestion)", () => {
    it("should return normal actions with all buttons enabled by default", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: null,
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
      };

      const { result } = renderHook(() => useItemCardActions(props));

      expect(result.current).toHaveLength(3);
      expect(result.current[0].id).toBe("ai-sync");
      expect(result.current[1].id).toBe("edit");
      expect(result.current[2].id).toBe("delete");
    });

    it("should respect showEdit, showDelete, and showAiSync flags", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: null,
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
        showEdit: false,
        showDelete: false,
        showAiSync: false,
      };

      const { result } = renderHook(() => useItemCardActions(props));

      expect(result.current).toHaveLength(0);
    });

    it("should use actionIdPrefix correctly", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: null,
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
        actionIdPrefix: "experience",
      };

      const { result } = renderHook(() => useItemCardActions(props));

      expect(result.current[0].id).toBe("experience-ai-sync");
      expect(result.current[1].id).toBe("experience-edit");
      expect(result.current[2].id).toBe("experience-delete");
    });

    it("should call correct callbacks when action buttons are clicked", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: null,
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
      };

      const { result } = renderHook(() => useItemCardActions(props));

      // Test AI sync action
      result.current[0].onClick();
      expect(mockOnAiSync).toHaveBeenCalledWith(mockItem);

      // Test edit action
      result.current[1].onClick();
      expect(mockOnEdit).toHaveBeenCalledWith(mockItem);

      // Test delete action
      result.current[2].onClick();
      expect(mockOnDelete).toHaveBeenCalledWith("test-item-1");
    });
  });

  describe("suggestion state", () => {
    it("should return suggestion actions when suggestionType and callbacks are provided", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: "new",
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
        onAccept: mockOnAccept,
        onDiscard: mockOnDiscard,
      };

      const { result } = renderHook(() => useItemCardActions(props));

      expect(result.current).toHaveLength(3); // Edit + Accept + Discard
      expect(result.current[0].id).toBe("edit");
      expect(result.current[1].id).toBe("accept");
      expect(result.current[2].id).toBe("discard");
    });

    it("should hide edit button in suggestion state when allowEditInSuggestion is false", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: "new",
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
        onAccept: mockOnAccept,
        onDiscard: mockOnDiscard,
        allowEditInSuggestion: false,
      };

      const { result } = renderHook(() => useItemCardActions(props));

      expect(result.current).toHaveLength(2); // Only Accept + Discard
      expect(result.current[0].id).toBe("accept");
      expect(result.current[1].id).toBe("discard");
    });

    it("should call correct suggestion callbacks when clicked", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: "updated",
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
        onAccept: mockOnAccept,
        onDiscard: mockOnDiscard,
      };

      const { result } = renderHook(() => useItemCardActions(props));

      // Test edit action
      result.current[0].onClick();
      expect(mockOnEdit).toHaveBeenCalledWith(mockItem);

      // Test accept action
      result.current[1].onClick();
      expect(mockOnAccept).toHaveBeenCalledWith("test-item-1");

      // Test discard action
      result.current[2].onClick();
      expect(mockOnDiscard).toHaveBeenCalledWith("test-item-1");
    });

    it("should return normal actions when suggestionType is provided but callbacks are missing", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: "new",
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
        // onAccept and onDiscard are missing
      };

      const { result } = renderHook(() => useItemCardActions(props));

      // Should fall back to normal actions
      expect(result.current).toHaveLength(3);
      expect(result.current[0].id).toBe("ai-sync");
      expect(result.current[1].id).toBe("edit");
      expect(result.current[2].id).toBe("delete");
    });
  });

  describe("memoization", () => {
    it("should memoize results when dependencies don't change", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: null,
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
      };

      const { result, rerender } = renderHook(() => useItemCardActions(props));
      const firstResult = result.current;

      // Rerender with same props
      rerender();

      expect(result.current).toBe(firstResult);
    });

    it("should update when dependencies change", () => {
      const props: UseItemCardActionsProps<{ id: string }> = {
        item: mockItem,
        suggestionType: null,
        onEdit: mockOnEdit,
        onDelete: mockOnDelete,
        onAiSync: mockOnAiSync,
      };

      const { result, rerender } = renderHook(
        (hookProps: UseItemCardActionsProps<{ id: string }>) =>
          useItemCardActions(hookProps),
        { initialProps: props }
      );
      const firstResult = result.current;

      // Rerender with different showEdit value
      rerender({
        ...props,
        showEdit: false,
      });

      expect(result.current).not.toBe(firstResult);
      expect(result.current).toHaveLength(2); // Should now exclude edit button
    });
  });
});
