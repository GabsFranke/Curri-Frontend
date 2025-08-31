import { useEffect, useRef, useCallback } from "react";

interface UseSmartScrollProps {
  enabled?: boolean;
  threshold?: number; // How close to bottom to consider "at bottom" (in pixels)
  smooth?: boolean; // Whether to use smooth scrolling
}

interface UseSmartScrollReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  scrollToBottom: () => void;
  isAtBottom: () => boolean;
  forceScrollToBottom: () => void; // Force scroll regardless of position
}

/**
 * Custom hook for smart scrolling behavior in chat interfaces
 * Only auto-scrolls when user is already at the bottom
 */
export function useSmartScroll({
  enabled = true,
  threshold = 10,
  smooth = false,
}: UseSmartScrollProps = {}): UseSmartScrollReturn {
  const containerRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);
  const scrollHeightRef = useRef(0);
  const isScrollingRef = useRef(false);

  /**
   * Check if the container is scrolled to the bottom
   */
  const isAtBottom = useCallback((): boolean => {
    const container = containerRef.current;
    if (!container) return true;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const scrolledToBottom =
      scrollTop + clientHeight >= scrollHeight - threshold;
    return scrolledToBottom;
  }, [threshold]);

  /**
   * Scroll to the bottom of the container (only if user was at bottom)
   */
  const scrollToBottom = useCallback((): void => {
    if (!enabled || !isAtBottomRef.current) return;

    const container = containerRef.current;
    if (container) {
      isScrollingRef.current = true;
      if (smooth) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
        // Reset scrolling flag after animation
        setTimeout(() => {
          isScrollingRef.current = false;
        }, 300);
      } else {
        container.scrollTop = container.scrollHeight;
        isScrollingRef.current = false;
      }
    }
  }, [enabled, smooth]);

  /**
   * Force scroll to bottom regardless of current position
   */
  const forceScrollToBottom = useCallback((): void => {
    const container = containerRef.current;
    if (container) {
      isScrollingRef.current = true;
      if (smooth) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
        setTimeout(() => {
          isScrollingRef.current = false;
          isAtBottomRef.current = true;
        }, 300);
      } else {
        container.scrollTop = container.scrollHeight;
        isScrollingRef.current = false;
        isAtBottomRef.current = true;
      }
    }
  }, [smooth]);

  /**
   * Handle scroll events to track if user is at bottom
   */
  const handleScroll = useCallback(() => {
    // Don't update state if we're programmatically scrolling
    if (isScrollingRef.current) return;

    const nowAtBottom = isAtBottom();

    isAtBottomRef.current = nowAtBottom;

    const container = containerRef.current;
    if (container) {
      scrollHeightRef.current = container.scrollHeight;
    }
  }, [isAtBottom]);

  /**
   * Auto-scroll when content changes if user was at bottom
   */
  const checkForContentChanges = useCallback(() => {
    if (!enabled) return;

    const container = containerRef.current;
    if (!container) return;

    const currentScrollHeight = container.scrollHeight;
    const previousScrollHeight = scrollHeightRef.current;

    // If content height increased and user was at bottom, scroll to new bottom
    if (currentScrollHeight > previousScrollHeight && isAtBottomRef.current) {
      scrollToBottom();
    }

    scrollHeightRef.current = currentScrollHeight;
  }, [enabled, scrollToBottom]);

  // Set up scroll listener
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll, enabled]);

  // Set up mutation observer to detect content changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;

    const observer = new MutationObserver(() => {
      // Use requestAnimationFrame to ensure DOM updates are complete
      requestAnimationFrame(checkForContentChanges);
    });

    observer.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, [checkForContentChanges, enabled]);

  // Set up resize observer to handle container size changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;

    const resizeObserver = new ResizeObserver(() => {
      // Check if we should scroll after resize
      requestAnimationFrame(checkForContentChanges);
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [checkForContentChanges, enabled]);

  // Initialize state
  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      isAtBottomRef.current = isAtBottom();
      scrollHeightRef.current = container.scrollHeight;
    }
  }, [isAtBottom]);

  return {
    containerRef,
    scrollToBottom,
    isAtBottom,
    forceScrollToBottom,
  };
}
