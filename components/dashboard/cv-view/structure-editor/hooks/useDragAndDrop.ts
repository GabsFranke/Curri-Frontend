import { useState, useCallback, DragEvent } from "react";

export interface DragAndDropState {
  draggedIndex: number | null;
  draggedOver: number | null;
}

export interface UseDragAndDropResult {
  draggedIndex: number | null;
  draggedOver: number | null;
  handleDragStart: (index: number) => (e: DragEvent) => void;
  handleDragEnter: (index: number) => (e: DragEvent) => void;
  handleDragOver: (e: DragEvent) => void;
  handleDragLeave: (e: DragEvent) => void;
  handleDrop: (e: DragEvent) => void;
  handleDragEnd: (e: DragEvent) => void;
}

/**
 * Custom hook for drag-and-drop reordering functionality
 * 
 * @param onReorder - Callback function called when items are reordered
 * @returns Drag and drop handlers and state
 */
export function useDragAndDrop(
  onReorder: (fromIndex: number, toIndex: number) => void
): UseDragAndDropResult {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [draggedOver, setDraggedOver] = useState<number | null>(null);

  const handleDragStart = useCallback((index: number) => (e: DragEvent) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/html", e.currentTarget.innerHTML);
  }, []);

  const handleDragEnter = useCallback((index: number) => (e: DragEvent) => {
    e.preventDefault();
    setDraggedOver(index);
  }, []);

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault();
    // Only clear if leaving the container
    if (e.currentTarget === e.target) {
      setDraggedOver(null);
    }
  }, []);

  const handleDrop = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (draggedIndex !== null && draggedOver !== null && draggedIndex !== draggedOver) {
      onReorder(draggedIndex, draggedOver);
    }

    setDraggedIndex(null);
    setDraggedOver(null);
  }, [draggedIndex, draggedOver, onReorder]);

  const handleDragEnd = useCallback((e: DragEvent) => {
    e.preventDefault();
    setDraggedIndex(null);
    setDraggedOver(null);
  }, []);

  return {
    draggedIndex,
    draggedOver,
    handleDragStart,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd,
  };
}
