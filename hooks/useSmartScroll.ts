import { useEffect, useRef, useCallback } from "react";

interface UseSmartScrollProps {
  enabled?: boolean;
  threshold?: number;
  smooth?: boolean;
}

interface UseSmartScrollReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  scrollToBottom: () => void;
  isAtBottom: () => boolean;
  forceScrollToBottom: () => void;
}

/**
 * Custom hook for smart scrolling behavior in chat interfaces
 * Only auto-scrolls when user is already at the bottom
 */
export function useSmartScroll({
  enabled = true,
  threshold = 100,
  smooth = false,
}: UseSmartScrollProps = {}): UseSmartScrollReturn {
  const containerRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);
  const isScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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
    if (!container) return;

    isScrollingRef.current = true;
    
    // Clear any pending scroll timeout
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    if (smooth) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
      scrollTimeoutRef.current = setTimeout(() => {
        isScrollingRef.current = false;
      }, 300);
    } else {
      container.scrollTop = container.scrollHeight;
      scrollTimeoutRef.current = setTimeout(() => {
        isScrollingRef.current = false;
      }, 100);
    }
  }, [enabled, smooth]);

  /**
   * Force scroll to bottom regardless of current position
   */
  const forceScrollToBottom = useCallback((): void => {
    const container = containerRef.current;
    if (!container) return;

    isScrollingRef.current = true;
    isAtBottomRef.current = true;

    if (smooth) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
      setTimeout(() => {
        isScrollingRef.current = false;
      }, 300);
    } else {
      container.scrollTop = container.scrollHeight;
      isScrollingRef.current = false;
    }
  }, [smooth]);

  /**
   * Handle scroll events to track if user is at bottom
   */
  const handleScroll = useCallback(() => {
    if (isScrollingRef.current) return;
    isAtBottomRef.current = isAtBottom();
  }, [isAtBottom]);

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
      if (isAtBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom());
      }
    });

    observer.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, [enabled, scrollToBottom]);

  // Set up resize observer on the container to detect size changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;

    const resizeObserver = new ResizeObserver(() => {
      if (isAtBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom());
      }
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [enabled, scrollToBottom]);

  // Initialize state
  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      isAtBottomRef.current = isAtBottom();
    }
  }, [isAtBottom]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  return {
    containerRef,
    scrollToBottom,
    isAtBottom,
    forceScrollToBottom,
  };
}
