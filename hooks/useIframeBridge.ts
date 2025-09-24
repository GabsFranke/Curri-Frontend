import { RefObject, useCallback, useEffect, useMemo } from "react";

/**
 * Message types for iframe communication
 */
export type IframeMessageType =
  | "CONTENT_CHANGE"
  | "CONTENT_UPDATE"
  | "STYLE_CHANGE"
  | "READY"
  | "ERROR"
  | "PAGE_COUNT"
  | "PAGE_NAVIGATION";

/**
 * Interface for iframe messages
 */
export interface IframeMessage {
  type: IframeMessageType;
  payload?: Record<string, unknown>;
  id?: string;
  iframeId?: string; // Add iframe identifier for message routing
}

/**
 * Callback types for iframe communication
 */
export type ContentChangeCallback = (
  content: Partial<Record<string, unknown>>
) => void;
export type StyleChangeCallback = (
  styles: Partial<Record<string, unknown>>
) => void;
export type PageCountCallback = (totalPages: number) => void;
export type ErrorCallback = (error: string) => void;
export type ReadyCallback = () => void;

export interface UseIframeBridgeOptions {
  enableInlineEdit?: boolean; // Not directly used by the hook, but for the script generator
  onContentChange?: ContentChangeCallback;
  onStyleChange?: StyleChangeCallback;
  onPageCount?: PageCountCallback;
  onError?: ErrorCallback;
  onReady?: ReadyCallback;
}

export const useIframeBridge = (
  iframeRef: RefObject<HTMLIFrameElement | null>,
  options: UseIframeBridgeOptions
) => {
  const { onContentChange, onStyleChange, onPageCount, onError, onReady } =
    options;

  const iframeId = useMemo(
    () => `iframe-${Math.random().toString(36).substr(2, 9)}`,
    []
  );

  const handleMessage = useCallback(
    (event: MessageEvent<IframeMessage>) => {
      if (event.origin !== window.origin) return;

      if (
        typeof event.data !== "object" ||
        event.data === null ||
        !("iframeId" in event.data) ||
        event.data.iframeId !== iframeId
      ) {
        return;
      }

      const { type, payload } = event.data;

      switch (type) {
        case "READY":
          if (onReady) onReady();
          break;
        case "CONTENT_CHANGE":
          if (onContentChange && payload) {
            onContentChange(payload);
          }
          break;
        case "STYLE_CHANGE":
          if (onStyleChange && payload) {
            onStyleChange(payload);
          }
          break;
        case "PAGE_COUNT":
          if (
            onPageCount &&
            payload &&
            "totalPages" in payload &&
            typeof payload.totalPages === "number"
          ) {
            onPageCount(payload.totalPages);
          }
          break;
        case "ERROR":
          const errorMessage =
            payload &&
            "message" in payload &&
            typeof payload.message === "string"
              ? payload.message
              : "An error occurred in the preview";
          if (onError) onError(errorMessage);
          break;
        default:
          break;
      }
    },
    [onContentChange, onStyleChange, onPageCount, onError, onReady, iframeId]
  );

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [handleMessage]);

  const sendMessage = useCallback(
    (message: IframeMessage): boolean => {
      if (!iframeRef.current || !iframeRef.current.contentWindow) {
        return false;
      }

      try {
        const messageWithId = {
          ...message,
          iframeId,
        };
        iframeRef.current.contentWindow.postMessage(
          messageWithId,
          window.origin
        );
        return true;
      } catch (error) {
        console.error("Failed to send message to iframe:", error);
        return false;
      }
    },
    [iframeRef, iframeId]
  );

  const sendStyleUpdate = useCallback(
    (styles: Record<string, unknown>, additionalCSS?: string): boolean => {
      return sendMessage({
        type: "STYLE_CHANGE",
        payload: { styles, additionalCSS },
      });
    },
    [sendMessage]
  );

  const sendContentUpdate = useCallback(
    (content: string): boolean => {
      return sendMessage({
        type: "CONTENT_UPDATE",
        payload: { content },
      });
    },
    [sendMessage]
  );

  const sendPageNavigation = useCallback(
    (currentPage: number): boolean => {
      return sendMessage({
        type: "PAGE_NAVIGATION",
        payload: { currentPage },
      });
    },
    [sendMessage]
  );

  const generateInteractiveScript = useCallback(
    (enableInlineEdit: boolean): string => {
      return `
        <script>
          let isEditing = false;
          let currentEditElement = null;
          
          // Send ready message to parent
          function sendMessage(type, payload) {
            window.parent.postMessage({ type: type, payload: payload, iframeId: "${iframeId}" }, window.origin);
          }
          
          // Initialize inline editing
          function initInlineEdit() {
            if (!${enableInlineEdit}) return;
            
            const editableElements = document.querySelectorAll('[data-editable]');
            editableElements.forEach(element => {
              element.classList.add('editable-content');
              element.addEventListener('click', handleEditClick);
              element.addEventListener('blur', handleEditBlur);
              element.addEventListener('keydown', handleEditKeydown);
            });
          }
          
          // Handle edit click
          function handleEditClick(e) {
            if (isEditing) return;
            
            e.preventDefault();
            const element = e.target;
            
            if (element.hasAttribute('data-editable')) {
              startEdit(element);
            }
          }
          
          // Start editing
          function startEdit(element) {
            isEditing = true;
            currentEditElement = element;
            element.classList.add('editing');
            element.contentEditable = 'true';
            element.focus();
            
            // Store original content for cancel functionality
            element.dataset.originalContent = element.textContent;
            
            // Select text
            const range = document.createRange();
            range.selectNodeContents(element);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          }
          
          // Handle edit blur
          function handleEditBlur(e) {
            if (!isEditing) return;
            finishEdit(e.target);
          }
          
          // Handle edit keydown
          function handleEditKeydown(e) {
            if (!isEditing) return;
            
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              finishEdit(e.target);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              cancelEdit(e.target);
            }
          }
          
          // Finish editing
          function finishEdit(element) {
            if (!isEditing || element !== currentEditElement) return;
            
            isEditing = false;
            element.classList.remove('editing');
            element.contentEditable = 'false';
            
            const newContent = element.textContent || element.innerHTML;
            const fieldName = element.getAttribute('data-field');
            const sectionName = element.getAttribute('data-section');
            
            // Inline edit finished
            
            // Clean up stored original content
            delete element.dataset.originalContent;
            
            // Send content change to parent
            sendMessage('CONTENT_CHANGE', {
              field: fieldName,
              section: sectionName,
              value: newContent,
              element: element.outerHTML
            });
            
            currentEditElement = null;
          }
          
          // Cancel editing
          function cancelEdit(element) {
            if (!isEditing) return;
            
            // Restore original content
            if (element.dataset.originalContent) {
              element.textContent = element.dataset.originalContent;
              delete element.dataset.originalContent;
            }
            
            isEditing = false;
            element.classList.remove('editing');
            element.contentEditable = 'false';
            currentEditElement = null;
          }
          
          // Handle style updates and content updates from parent
          window.addEventListener('message', function(event) {
            if (event.origin !== window.origin) return;
            
            const { type, payload } = event.data;
            
            if (type === 'STYLE_CHANGE') {
              updateStyles(payload.styles, payload.additionalCSS);
            } else if (type === 'PAGE_NAVIGATION') {
              scrollToPage(payload.currentPage);
            } else if (type === 'CONTENT_UPDATE') {
              updateContent(payload.content);
            }
          });
          
          // Update content dynamically
          function updateContent(newContent) {
            const contentContainer = document.getElementById('cv-content');
            if (contentContainer && newContent) {
              // Check if we're currently editing
              const wasEditing = isEditing;
              const currentEditElementData = currentEditElement ? {
                element: currentEditElement,
                originalContent: currentEditElement.dataset.originalContent,
                field: currentEditElement.getAttribute('data-field'),
                section: currentEditElement.getAttribute('data-section')
              } : null;

              contentContainer.innerHTML = newContent;
              
              // Reinitialize inline editing after content update
              initInlineEdit();
              
              // If we were editing, restore the editing state on the corresponding element
              if (wasEditing && currentEditElementData) {
                const newElement = contentContainer.querySelector('[data-field="' + currentEditElementData.field + '"][data-section="' + currentEditElementData.section + '"]');
                if (newElement) {
                  startEdit(newElement);
                  if (currentEditElementData.originalContent) {
                    newElement.dataset.originalContent = currentEditElementData.originalContent;
                  }
                } else {
                }
              }
              
              // Recalculate page count after content change
              setTimeout(() => {
                addPageBoundaries();
                countPages();
              }, 0);
            } else {
            }
          }
          
          // Update styles dynamically with batched DOM updates
          function updateStyles(newStyles, additionalCSS) {
            // Batch DOM updates for better performance
            requestAnimationFrame(() => {
              // Update generated styles and additional CSS if provided (also batched)
              if (additionalCSS !== undefined) {
                // Find the position of the comment markers
                const a4ConstraintStart = additionalCSS.indexOf('/* A4 Constraint CSS */');
                const generatedCssStart = additionalCSS.indexOf('/* Generated CSS */');
                
                let baseCSSContent = '';
                let restOfCSS = '';
                
                if (a4ConstraintStart !== -1 && generatedCssStart !== -1) {
                  // Extract base CSS content (between A4 Constraint comment and Generated CSS comment)
                  const startContent = a4ConstraintStart + '/* A4 Constraint CSS */'.length;
                  baseCSSContent = additionalCSS.substring(startContent, generatedCssStart);
                  
                  // Get the rest of the CSS after the Generated CSS comment
                  restOfCSS = additionalCSS.substring(generatedCssStart + '/* Generated CSS */'.length);
                } else {
                  // Fallback: just use the entire additional CSS for the rest
                  restOfCSS = additionalCSS;
                }
                
                // Update base styles element
                let baseStyleEl = document.getElementById('base-styles');
                if (baseStyleEl) {
                  baseStyleEl.textContent = baseCSSContent;
                }
                
                // Update additional styles element
                let additionalStyleEl = document.getElementById('additional-styles');
                if (!additionalStyleEl) {
                  additionalStyleEl = document.createElement('style');
                  additionalStyleEl.id = 'additional-styles';
                  document.head.appendChild(additionalStyleEl);
                }
                
                // Set the remaining CSS content
                additionalStyleEl.textContent = restOfCSS || '';
              }
              
              // Trigger layout recalculation after style updates
              setTimeout(() => {
                countPages();
              }, 0);
            });
          }
          
          // Count pages with simplified height calculation
          function countPages() {
            // Use adjusted page height to match PDF output
            const usablePageHeight = 1070;
            
            // Get the content container (should be .a4-content)
            const contentContainer = document.querySelector('.a4-content') || document.body;
            const contentHeight = contentContainer.scrollHeight;
            
            // Calculate page count based on actual content height
            const estimatedPages = Math.max(1, Math.ceil(contentHeight / usablePageHeight));
            
            // Refresh page boundaries when page count changes
            addPageBoundaries();
            
            sendMessage('PAGE_COUNT', { totalPages: estimatedPages });
          }
          
          // Utility function to add page breaks
          function addPageBreak(element, type = 'after') {
            if (!element) return;
            
            element.classList.remove('page-break-before', 'page-break-after');
            
            if (type === 'before') {
              element.classList.add('page-break-before');
            } else if (type === 'after') {
              element.classList.add('page-break-after');
            }
            
            // Recalculate page count after changes
            setTimeout(countPages, 100);
          }
          
          // Utility function to prevent page breaks inside element
          function avoidPageBreak(element) {
            if (!element) return;
            element.classList.add('page-break-inside-avoid');
          }
          
          // Add visual page boundaries for preview with PDF-accurate dimensions
          function addPageBoundaries() {
            const body = document.body;
            
            // Adjust page height to match PDF output more precisely
            // PDF shows page break after Education section, preview shows it before
            // Need to increase page height to fit more content per page
            const usablePageHeight = 1070; // Increased from 1000 to fit more content per page
            
            // Get the content container and calculate pages
            const contentContainer = document.querySelector('.a4-content') || document.body;
            const contentHeight = contentContainer.scrollHeight;
            const pageCount = Math.max(1, Math.ceil(contentHeight / usablePageHeight));
            
            // Remove existing page indicators
            const existingIndicators = document.querySelectorAll('.page-break-indicator, .page-container');
            existingIndicators.forEach(indicator => indicator.remove());
            
            // Add page break indicators with improved positioning
            for (let i = 1; i < pageCount; i++) {
              const breakPosition = i * usablePageHeight;
              
              // Find all block-level elements that could be good insertion points
              const blockElements = Array.from(contentContainer.querySelectorAll('div, p, h1, h2, h3, h4, h5, h6, section, article, ul, ol, li'));
              let bestElement = null;
              let minDistance = Infinity;
              
              for (const element of blockElements) {
                const rect = element.getBoundingClientRect();
                const containerRect = contentContainer.getBoundingClientRect();
                const elementTop = rect.top - containerRect.top + contentContainer.scrollTop;
                const elementBottom = elementTop + rect.height;
                
                // Prefer elements that start close to the page break position
                if (elementTop >= breakPosition - 20 && elementTop <= breakPosition + 20) {
                  const distance = Math.abs(elementTop - breakPosition);
                  if (distance < minDistance) {
                    minDistance = distance;
                    bestElement = element;
                  }
                }
                // Also consider elements that span across the page break
                else if (elementTop < breakPosition && elementBottom > breakPosition) {
                  const distance = Math.abs(elementTop - breakPosition);
                  if (distance < minDistance && minDistance > 50) { // Only if we haven't found a better candidate
                    minDistance = distance;
                    bestElement = element;
                  }
                }
              }
              
              // If we found a suitable element, insert the page break indicator
              if (bestElement && bestElement.parentNode) {
                const pageBreakIndicator = document.createElement('div');
                pageBreakIndicator.className = 'page-break-indicator';
                pageBreakIndicator.setAttribute('data-page', String(i + 1));
                
                bestElement.parentNode.insertBefore(pageBreakIndicator, bestElement);
              }
            }
          }
          
          // Scroll to a specific page with simplified calculation
          function scrollToPage(pageNumber) {
            if (!pageNumber || pageNumber < 1) return;
            
            // Use the same page height as page break calculation
            const pageHeight = 1150;
            
            // Calculate scroll position for the target page
            const targetScrollY = (pageNumber - 1) * pageHeight;
            
            // Smooth scroll to the target page
            window.scrollTo({
              top: targetScrollY,
              behavior: 'smooth'
            });
          }
          
          // Debug function to verify page break accuracy
          window.debugPageBreaks = function() {
            const contentContainer = document.querySelector('.a4-content') || document.body;
            const usablePageHeight = 1070;
            const contentHeight = contentContainer.scrollHeight;
            const pageCount = Math.max(1, Math.ceil(contentHeight / usablePageHeight));
            
            // Highlight page break positions
            const indicators = document.querySelectorAll('.page-break-indicator');
            indicators.forEach((indicator, index) => {
              indicator.style.borderTop = '3px solid red';
              indicator.style.position = 'relative';
              indicator.style.zIndex = '1000';
            });
          };
          
          // Initialize when DOM is ready
          document.addEventListener('DOMContentLoaded', function() {
            initInlineEdit();
            addPageBoundaries();
            countPages();
            sendMessage('READY', { timestamp: Date.now() });
          });
          
          // Handle errors
        </script>
      `;
    },
    [iframeId]
  );

  return {
    sendStyleUpdate,
    sendContentUpdate,
    sendPageNavigation,
    generateInteractiveScript,
  };
};
