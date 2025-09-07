/**
 * Message types for iframe communication
 */
export type IframeMessageType =
  | "CONTENT_CHANGE"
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

/**
 * Options for InlineEditor
 */
export interface InlineEditorOptions {
  enableInlineEdit: boolean;
  onContentChange?: ContentChangeCallback;
  onStyleChange?: StyleChangeCallback;
  onPageCount?: PageCountCallback;
  onError?: ErrorCallback;
  onReady?: ReadyCallback;
}

/**
 * Utility class for inline editing functionality and iframe communication
 */
export class InlineEditor {
  private static messageHandler:
    | ((event: MessageEvent<IframeMessage>) => void)
    | null = null;

  /**
   * Generate JavaScript code for iframe interactivity
   */
  static generateInteractiveScript(options: InlineEditorOptions): string {
    const { enableInlineEdit } = options;

    return `
      <script>
        let isEditing = false;
        let currentEditElement = null;
        
        // Send ready message to parent
        function sendMessage(type, payload) {
          window.parent.postMessage({ type, payload }, window.origin);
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
        
        // Handle style updates from parent
        window.addEventListener('message', function(event) {
          if (event.origin !== window.origin) return;
          
          const { type, payload } = event.data;
          
          if (type === 'STYLE_CHANGE') {
            updateStyles(payload.styles, payload.additionalCSS);
          } else if (type === 'PAGE_NAVIGATION') {
            scrollToPage(payload.currentPage);
          }
        });
        
        // Update styles dynamically with batched DOM updates
        function updateStyles(newStyles, additionalCSS) {
          // Batch DOM updates for better performance
          requestAnimationFrame(() => {
            const root = document.documentElement;
            
            if (newStyles) {
              // Batch CSS custom property updates
              const propertiesToSet = [];
              
              // Typography
              if (newStyles.typography) {
                const t = newStyles.typography;
                if (t.fontFamily) propertiesToSet.push(['--font-family', t.fontFamily]);
                if (t.fontSize) {
                  if (t.fontSize.base) propertiesToSet.push(['--font-size-base', t.fontSize.base]);
                  if (t.fontSize.heading1) propertiesToSet.push(['--font-size-heading1', t.fontSize.heading1]);
                  if (t.fontSize.heading2) propertiesToSet.push(['--font-size-heading2', t.fontSize.heading2]);
                  if (t.fontSize.heading3) propertiesToSet.push(['--font-size-heading3', t.fontSize.heading3]);
                  if (t.fontSize.small) propertiesToSet.push(['--font-size-small', t.fontSize.small]);
                }
                if (t.fontWeight) {
                  if (t.fontWeight.normal) propertiesToSet.push(['--font-weight-normal', t.fontWeight.normal]);
                  if (t.fontWeight.bold) propertiesToSet.push(['--font-weight-bold', t.fontWeight.bold]);
                  if (t.fontWeight.light) propertiesToSet.push(['--font-weight-light', t.fontWeight.light]);
                }
                if (t.lineHeight) propertiesToSet.push(['--line-height', t.lineHeight]);
                if (t.letterSpacing) propertiesToSet.push(['--letter-spacing', t.letterSpacing]);
              }
              
              // Colors
              if (newStyles.colors) {
                const c = newStyles.colors;
                if (c.primary) propertiesToSet.push(['--color-primary', c.primary]);
                if (c.secondary) propertiesToSet.push(['--color-secondary', c.secondary]);
                if (c.accent) propertiesToSet.push(['--color-accent', c.accent]);
                if (c.text) {
                  if (c.text.primary) propertiesToSet.push(['--color-text-primary', c.text.primary]);
                  if (c.text.secondary) propertiesToSet.push(['--color-text-secondary', c.text.secondary]);
                  if (c.text.disabled) propertiesToSet.push(['--color-text-disabled', c.text.disabled]);
                }
                if (c.background) {
                  if (c.background.primary) propertiesToSet.push(['--color-background-primary', c.background.primary]);
                  if (c.background.secondary) propertiesToSet.push(['--color-background-secondary', c.background.secondary]);
                  if (c.background.paper) propertiesToSet.push(['--color-background-paper', c.background.paper]);
                }
                if (c.border) propertiesToSet.push(['--color-border', c.border]);
              }
              
              // Layout
              if (newStyles.layout) {
                const l = newStyles.layout;
                if (l.margin) {
                  if (l.margin.page) propertiesToSet.push(['--margin-page', l.margin.page]);
                  if (l.margin.section) propertiesToSet.push(['--margin-section', l.margin.section]);
                  if (l.margin.element) propertiesToSet.push(['--margin-element', l.margin.element]);
                }
                if (l.padding) {
                  if (l.padding.page) propertiesToSet.push(['--padding-page', l.padding.page]);
                  if (l.padding.section) propertiesToSet.push(['--padding-section', l.padding.section]);
                  if (l.padding.element) propertiesToSet.push(['--padding-element', l.padding.element]);
                }
                if (l.spacing) {
                  if (l.spacing.xs) propertiesToSet.push(['--spacing-xs', l.spacing.xs]);
                  if (l.spacing.sm) propertiesToSet.push(['--spacing-sm', l.spacing.sm]);
                  if (l.spacing.md) propertiesToSet.push(['--spacing-md', l.spacing.md]);
                  if (l.spacing.lg) propertiesToSet.push(['--spacing-lg', l.spacing.lg]);
                  if (l.spacing.xl) propertiesToSet.push(['--spacing-xl', l.spacing.xl]);
                }
                if (l.borderRadius) propertiesToSet.push(['--border-radius', l.borderRadius]);
                if (l.borderWidth) propertiesToSet.push(['--border-width', l.borderWidth]);
              }
              
              // Apply all properties in a batch
              propertiesToSet.forEach(([property, value]) => {
                if (value !== undefined && value !== null) {
                  root.style.setProperty(property, value);
                }
              });
            }
            
            // Update additional CSS if provided (also batched)
            if (additionalCSS !== undefined) {
              let additionalStyleEl = document.getElementById('additional-styles');
              if (!additionalStyleEl) {
                additionalStyleEl = document.createElement('style');
                additionalStyleEl.id = 'additional-styles';
                document.head.appendChild(additionalStyleEl);
              }
              additionalStyleEl.textContent = additionalCSS || '';
            }
            
            // Trigger layout recalculation after style updates
            setTimeout(() => {
              countPages();
            }, 0);
          });
        }
        
        // Count pages based on content height and CSS page settings
        function countPages() {
          const body = document.body;
          const computedStyle = window.getComputedStyle(body);
          
          // Get page dimensions (default A4: 210mm × 297mm at 96 DPI)
          let pageHeight = 1123; // A4 height in pixels (297mm * 96/25.4)
          
          // Try to get page height from CSS if specified
          const cssPageHeight = computedStyle.getPropertyValue('--page-height');
          if (cssPageHeight && cssPageHeight !== 'auto') {
            const height = parseFloat(cssPageHeight);
            if (!isNaN(height)) {
              pageHeight = height;
            }
          }
          
          // Account for page margins
          const marginTop = parseFloat(computedStyle.getPropertyValue('--margin-page')) || 72; // 2cm default
          const marginBottom = marginTop;
          const usablePageHeight = pageHeight - marginTop - marginBottom;
          
          // Calculate content height
          const contentHeight = body.scrollHeight;
          
          // Estimate page count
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
        
        // Add visual page boundaries for preview
        function addPageBoundaries() {
          const body = document.body;
          const computedStyle = window.getComputedStyle(body);
          
          // Get page dimensions (default A4: 210mm × 297mm at 96 DPI)
          let pageHeight = 1123; // A4 height in pixels (297mm * 96/25.4)
          
          // Try to get page height from CSS if specified
          const cssPageHeight = computedStyle.getPropertyValue('--page-height');
          if (cssPageHeight && cssPageHeight !== 'auto') {
            const height = parseFloat(cssPageHeight);
            if (!isNaN(height)) {
              pageHeight = height;
            }
          }
          
          // Account for page margins
          const marginTop = parseFloat(computedStyle.getPropertyValue('--margin-page')) || 72; // 2cm default
          const marginBottom = marginTop;
          const usablePageHeight = pageHeight - marginTop - marginBottom;
          
          // Calculate content height
          const contentHeight = body.scrollHeight;
          
          // Calculate number of pages
          const pageCount = Math.max(1, Math.ceil(contentHeight / usablePageHeight));
          
          // Remove existing page indicators
          const existingIndicators = document.querySelectorAll('.page-break-indicator, .page-container');
          existingIndicators.forEach(indicator => indicator.remove());
          
          // Add page break indicators
          for (let i = 1; i < pageCount; i++) {
            const breakPosition = i * usablePageHeight;
            
            // Find the element at this position
            const elementsAtPosition = document.elementsFromPoint(
              body.offsetWidth / 2,
              breakPosition
            );
            
            // Find a suitable parent element to insert the page break before
            let insertTarget = null;
            for (const element of elementsAtPosition) {
              if (element !== body && element !== document.documentElement) {
                // Try to find a block-level element
                const style = window.getComputedStyle(element);
                if (style.display === 'block' || element.tagName.match(/^(DIV|P|H[1-6]|SECTION|ARTICLE)$/)) {
                  insertTarget = element;
                  break;
                }
              }
            }
            
            if (insertTarget) {
              const pageBreakIndicator = document.createElement('div');
              pageBreakIndicator.className = 'page-break-indicator';
              
              insertTarget.parentNode.insertBefore(pageBreakIndicator, insertTarget);
            }
          }
        }
        
        // Scroll to a specific page
        function scrollToPage(pageNumber) {
          if (!pageNumber || pageNumber < 1) return;
          
          const body = document.body;
          const computedStyle = window.getComputedStyle(body);
          
          // Get page dimensions (default A4: 210mm × 297mm at 96 DPI)
          let pageHeight = 1123; // A4 height in pixels (297mm * 96/25.4)
          
          // Try to get page height from CSS if specified
          const cssPageHeight = computedStyle.getPropertyValue('--page-height');
          if (cssPageHeight && cssPageHeight !== 'auto') {
            const height = parseFloat(cssPageHeight);
            if (!isNaN(height)) {
              pageHeight = height;
            }
          }
          
          // Calculate scroll position for the target page
          const targetScrollY = (pageNumber - 1) * pageHeight;
          
          // Smooth scroll to the target page
          window.scrollTo({
            top: targetScrollY,
            behavior: 'smooth'
          });
        }
        
        // Initialize when DOM is ready
        document.addEventListener('DOMContentLoaded', function() {
          initInlineEdit();
          addPageBoundaries();
          countPages();
          sendMessage('READY', { timestamp: Date.now() });
        });
        
        // Handle errors
        window.addEventListener('error', function(e) {
          sendMessage('ERROR', { message: e.message, stack: e.error?.stack });
        });
      </script>
    `;
  }

  /**
   * Setup iframe message handling
   */
  static setupMessageHandler(options: InlineEditorOptions): () => void {
    const { onContentChange, onStyleChange, onPageCount, onError, onReady } =
      options;

    const handleMessage = (event: MessageEvent<IframeMessage>) => {
      if (event.origin !== window.origin) return;

      const { type, payload } = event.data;

      switch (type) {
        case "READY":
          onReady?.();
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
          console.error("Iframe error:", payload);
          const errorMessage =
            payload &&
            "message" in payload &&
            typeof payload.message === "string"
              ? payload.message
              : "An error occurred in the preview";
          onError?.(errorMessage);
          break;

        default:
          break;
      }
    };

    // Store reference for cleanup
    this.messageHandler = handleMessage;
    window.addEventListener("message", handleMessage);

    // Return cleanup function
    return () => {
      if (this.messageHandler) {
        window.removeEventListener("message", this.messageHandler);
        this.messageHandler = null;
      }
    };
  }

  /**
   * Send message to iframe
   */
  static sendMessageToIframe(
    iframeRef: { current: HTMLIFrameElement },
    message: IframeMessage
  ): boolean {
    if (!iframeRef.current.contentWindow) {
      return false;
    }

    try {
      iframeRef.current.contentWindow.postMessage(message, window.origin);
      return true;
    } catch (error) {
      console.error("Failed to send message to iframe:", error);
      return false;
    }
  }

  /**
   * Send style update to iframe
   */
  static sendStyleUpdate(
    iframeRef: { current: HTMLIFrameElement },
    styles: Record<string, unknown>,
    additionalCSS?: string
  ): boolean {
    return this.sendMessageToIframe(iframeRef, {
      type: "STYLE_CHANGE",
      payload: { styles, additionalCSS },
    });
  }

  /**
   * Send page navigation to iframe
   */
  static sendPageNavigation(
    iframeRef: { current: HTMLIFrameElement },
    currentPage: number
  ): boolean {
    return this.sendMessageToIframe(iframeRef, {
      type: "PAGE_NAVIGATION",
      payload: { currentPage },
    });
  }

  /**
   * Cleanup message handlers
   */
  static cleanup(): void {
    if (this.messageHandler) {
      window.removeEventListener("message", this.messageHandler);
      this.messageHandler = null;
    }
  }
}

export default InlineEditor;
