let iframeId = null; // To be initialized
let inlineEditEnabled = false; // Track inline edit state
let hoverTimeout = null; // For debouncing hover events
let scrollTimeout = null; // For debouncing scroll events
let resizeTimeout = null; // For debouncing resize events
let lastHoveredElement = null; // Track last hovered element to prevent duplicate events
let toolbarHovered = false; // Track if toolbar is being hovered
let pendingEditPath = null; // Element to edit once the next content update renders it
let editOriginal = null; // { path, html, text } of the element in edit mode, as it was before typing
let highlightPaths = []; // data-paths of Curri's suggested changes, marked on the page

// Send ready message to parent
function sendMessage(type, payload) {
  if (!iframeId) {
    return;
  }
  window.parent.postMessage(
    { type: type, payload: payload, iframeId: iframeId },
    window.origin
  );
}

// Initialize inline editing with new action-based approach
function initInlineEdit() {
  if (!inlineEditEnabled) return; // Only initialize if enabled

  const editableElements = document.querySelectorAll("[data-editable]");
  editableElements.forEach((element) => {
    element.classList.add("editable-content");

    // Add hover event listeners for toolbar display
    element.addEventListener("mouseenter", handleElementHover);
    element.addEventListener("mouseleave", handleElementLeave);

    // Add click and double-click support
    element.addEventListener("click", handleElementClick);
    element.addEventListener("dblclick", handleElementDoubleClick);

    // Add keyboard support for editing mode
    element.addEventListener("keydown", handleEditKeydown);
    element.addEventListener("blur", handleEditBlur);
  });

  const deletableContainers = document.querySelectorAll(
    "[data-deletable-item]"
  );
  deletableContainers.forEach((element) => {
    // Skip elements that are both editable and deletable (like highlights)
    // They're already handled by the editable elements loop above
    if (element.hasAttribute("data-editable")) {
      return;
    }
    element.addEventListener("mouseenter", handleContainerHover);
    element.addEventListener("mouseleave", handleContainerLeave);
  });

  // Add viewport event listeners for toolbar positioning
  window.addEventListener("scroll", handleScroll, { passive: true });
  window.addEventListener("resize", handleResize, { passive: true });

  // Add document click listener to clear persistent flags when clicking elsewhere
  document.addEventListener("click", handleDocumentClick, true);
}

// Cleanup inline editing
function cleanupInlineEdit() {
  const interactiveElements = document.querySelectorAll(
    "[data-editable], [data-deletable-item]"
  );
  interactiveElements.forEach((element) => {
    element.classList.remove("editable-content");

    // Remove all event listeners
    element.removeEventListener("mouseenter", handleElementHover);
    element.removeEventListener("mouseleave", handleElementLeave);
    element.removeEventListener("click", handleElementClick);
    element.removeEventListener("dblclick", handleElementDoubleClick);
    element.removeEventListener("keydown", handleEditKeydown);
    element.removeEventListener("blur", handleEditBlur);

    // Reset contentEditable if it was set
    if (element.contentEditable === "true") {
      element.contentEditable = "false";
    }
  });

  // Clear any pending timeouts
  if (hoverTimeout) {
    clearTimeout(hoverTimeout);
    hoverTimeout = null;
  }
  if (scrollTimeout) {
    clearTimeout(scrollTimeout);
    scrollTimeout = null;
  }
  if (resizeTimeout) {
    clearTimeout(resizeTimeout);
    resizeTimeout = null;
  }

  // Remove viewport event listeners
  window.removeEventListener("scroll", handleScroll);
  window.removeEventListener("resize", handleResize);
  document.removeEventListener("click", handleDocumentClick, true);

  // Reset tracking variables
  lastHoveredElement = null;
  toolbarHovered = false;
}

// Handle element hover - show toolbar with debouncing
function handleElementHover(e) {
  if (!inlineEditEnabled) return;

  const element = e.target;

  // Ignore hovers on deletable containers UNLESS they are also editable (like highlight items)
  if (element.hasAttribute("data-deletable-item") && !element.hasAttribute("data-editable")) {
    return;
  }

  if (!element.hasAttribute("data-editable")) return;

  // Prevent duplicate events for the same element
  if (lastHoveredElement === element) return;

  // Clear any existing timeout
  if (hoverTimeout) {
    clearTimeout(hoverTimeout);
  }

  // Debounce hover events to prevent rapid firing
  hoverTimeout = setTimeout(() => {
    // Double-check element is still valid and visible
    if (
      (element.hasAttribute("data-editable") ||
        element.hasAttribute("data-deletable-item")) &&
      isElementVisible(element)
    ) {
      lastHoveredElement = element;
      sendElementHover(element);
    }
  }, 100); // Slightly longer delay for better stability
}

// Handle element leave - hide toolbar with delay (unless persistent or toolbar hovered)
function handleElementLeave(e) {
  if (!inlineEditEnabled) return;

  const element = e.target;

  // Don't hide toolbar if element was clicked (persistent) or toolbar is being hovered
  if (element.hasAttribute("data-toolbar-persistent") || toolbarHovered) {
    return;
  }

  // Clear any existing timeout
  if (hoverTimeout) {
    clearTimeout(hoverTimeout);
  }

  // Add longer delay to prevent flickering when moving between element and toolbar
  hoverTimeout = setTimeout(() => {
    // Only hide if we're actually leaving the last hovered element, it's not persistent, and toolbar not hovered
    if (
      (lastHoveredElement === element || lastHoveredElement === null) &&
      !element.hasAttribute("data-toolbar-persistent") &&
      !toolbarHovered
    ) {
      lastHoveredElement = null;
      sendElementLeave();
    }
  }, 500); // Much longer delay to allow interaction with toolbar
}

// Handle element click - ask the parent to edit this element in place
function handleElementClick(e) {
  if (!inlineEditEnabled) return;

  const element = e.currentTarget;
  if (!element.hasAttribute("data-editable")) return;
  // Only the innermost editable element handles the click.
  if (e.target.closest("[data-editable]") !== element) return;
  // Clicks inside the element being edited move the caret.
  if (element.contentEditable === "true") return;

  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;

  const elementId = getElementId(element);
  const deletableParent = element.closest("[data-deletable-item]");
  sendMessage("ELEMENT_CLICK", {
    elementId: elementId,
    isDeletable: !!deletableParent || /\.\d+$/.test(elementId),
    deletableElementId: deletableParent ? getElementId(deletableParent) : elementId,
    bounds: rect.toJSON(),
  });
}

// Handle element double-click - enter edit mode immediately
function handleElementDoubleClick(e) {
  if (!inlineEditEnabled) return;

  e.preventDefault();
  const element = e.target;

  // Ensure we only edit elements that are actually marked as editable.
  if (element.hasAttribute("data-editable")) {
    // Prevent editing of deletable containers UNLESS they are also editable (like highlight items)
    const deletableParent = element.closest("[data-deletable-item]");
    if (deletableParent === element && !element.hasAttribute("data-editable")) {
      return; // Do not allow editing of the container itself.
    }

    const elementId = getElementId(element);
    sendMessage("ELEMENT_DOUBLE_CLICK", {
      elementId: elementId,
    });
  }
}

// Check if element is visible in viewport
function isElementVisible(element) {
  const rect = element.getBoundingClientRect();
  const viewportHeight =
    window.innerHeight || document.documentElement.clientHeight;
  const viewportWidth =
    window.innerWidth || document.documentElement.clientWidth;

  return (
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= viewportHeight &&
    rect.right <= viewportWidth &&
    rect.width > 0 &&
    rect.height > 0
  );
}

// Send element hover information to parent with viewport-aware positioning
function sendElementHover(element) {
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const deletableParent = element.closest("[data-deletable-item]");
  
  // The elementId for actions should always be the element hovered...
  const elementId = getElementId(element);
  
  // Check if element is inside a deletable container
  const hasDeleteableParent = !!deletableParent;
  const deleteElementId = hasDeleteableParent
    ? getElementId(deletableParent)
    : null;

  // Element is deletable if it's inside a deletable container OR if it's an inline deletable item
  const isInlineDeletable =
    element.hasAttribute("data-editable") &&
    getElementId(element).match(/\.\d+$/);

  const isDeletable = hasDeleteableParent || isInlineDeletable;

  sendMessage("ELEMENT_HOVER", {
    elementId: elementId,
    isDeletable: isDeletable,
    deletableElementId: deleteElementId || elementId,
    bounds: rect.toJSON(),
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    },
  });
}

// Send element leave message to parent
function sendElementLeave() {
  sendMessage("ELEMENT_LEAVE", {});
}

function handleContainerHover(e) {
  if (!inlineEditEnabled) return;
  const element = e.currentTarget;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  sendMessage("CONTAINER_HOVER", {
    elementId: getElementId(element),
    bounds: rect.toJSON(),
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    },
  });
}

function handleContainerLeave() {
  if (!inlineEditEnabled) return;
  sendMessage("CONTAINER_LEAVE", {});
}

// Get element ID from data-path or generate one
function getElementId(element) {
  return (
    element.getAttribute("data-path") ||
    element.id ||
    generateElementId(element)
  );
}

// Generate a unique ID for an element based on its attributes
function generateElementId(element) {
  // Fallback to a simple index-based ID if data-path and id are missing
  const index = Array.from(element.parentNode?.children || []).indexOf(element);
  return `generated-id-${index}`;
}

// Handle edit mode toggle from parent. `pending`: the element (an added
// bullet) arrives with the next content update; until then the path may
// still be another element's.
function handleEditModeToggle(elementId, enabled, pending) {
  const element = pending ? null : findElementById(elementId);

  // A new element (an added bullet) arrives with the next content update.
  if (!element && enabled) {
    pendingEditPath = elementId;
    return;
  }

  if (element) {
    // Allow editing if element has data-editable
    if (!element.hasAttribute("data-editable")) {
      return;
    }
    
    element.contentEditable = enabled ? "true" : "false";

    if (enabled) {
      editOriginal = { path: elementId, html: element.innerHTML, text: element.textContent.trim() };
      element.focus();
      selectElementText(element);
      element.classList.add("editing");
    } else {
      if (editOriginal && editOriginal.path === elementId) editOriginal = null;
      element.classList.remove("editing");
    }
  }
}

// Find element by ID (data-path, data-field, or id)
function findElementById(elementId) {
  // Try to find all elements with this data-path
  const elements = document.querySelectorAll(`[data-path="${elementId}"]`);
  
  if (elements.length === 0) {
    // Fallback to id attribute
    return document.getElementById(elementId);
  }
  
  if (elements.length === 1) {
    return elements[0];
  }
  
  // Multiple elements with same data-path - prefer the one with data-editable
  for (let i = 0; i < elements.length; i++) {
    if (elements[i].hasAttribute('data-editable')) {
      return elements[i];
    }
  }
  
  // If none have data-editable, return the first one
  return elements[0];
}

// Select all text in an element
function selectElementText(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

// Put the caret after the element's last character
function placeCaretAtEnd(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

// Handle keyboard events during editing
function handleEditKeydown(e) {
  const element = e.target;

  // Only handle if element is in edit mode
  if (element.contentEditable !== "true") return;

  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    // Send save message to parent
    const elementId = getElementId(element);
    const newContent = element.textContent || element.innerHTML;
    sendMessage("EDIT_SAVE", {
      elementId: elementId,
      content: newContent.trim(),
    });
  } else if (e.key === "Escape") {
    e.preventDefault();
    // The page shows the text as it was before typing
    if (editOriginal) {
      element.innerHTML = editOriginal.html;
    }
    // Send cancel message to parent
    const elementId = getElementId(element);
    sendMessage("EDIT_CANCEL", {
      elementId: elementId,
    });
  } else if (e.key === "Tab" && !e.shiftKey) {
    // The parent moves the focus to its line toolbar; leaving the line saves it (blur)
    sendMessage("EDIT_TAB", {
      elementId: getElementId(element),
    });
  }
}

// Handle blur events during editing
function handleEditBlur(e) {
  const element = e.target;

  // Only handle if element is in edit mode
  if (element.contentEditable !== "true") return;

  // Send save message to parent when losing focus
  const elementId = getElementId(element);
  const newContent = element.textContent || element.innerHTML;
  sendMessage("EDIT_SAVE", {
    elementId: elementId,
    content: newContent.trim(),
  });
}

// Handle save trigger from parent toolbar
function handleTriggerSave(elementId) {
  const element = findElementById(elementId);
  if (element && element.contentEditable === "true") {
    const newContent = element.textContent || element.innerHTML;
    sendMessage("EDIT_SAVE", {
      elementId: elementId,
      content: newContent.trim(),
    });
  }
}

// Handle toolbar mouse enter - prevent hiding
function handleToolbarMouseEnter() {
  toolbarHovered = true;
  // Clear any pending hide timeouts
  if (hoverTimeout) {
    clearTimeout(hoverTimeout);
    hoverTimeout = null;
  }
}

// Handle toolbar mouse leave - allow hiding after delay
function handleToolbarMouseLeave() {
  toolbarHovered = false;

  // Check if we should hide the toolbar after a delay
  hoverTimeout = setTimeout(() => {
    // Only hide if no element is persistent and toolbar is not hovered
    const persistentElement = document.querySelector(
      "[data-editable][data-toolbar-persistent]"
    );
    if (!persistentElement && !toolbarHovered) {
      lastHoveredElement = null;
      sendElementLeave();
    }
  }, 300); // Shorter delay when leaving toolbar
}

// Handle document click - clear persistent flags when clicking elsewhere
function handleDocumentClick(e) {
  if (!inlineEditEnabled) return;

  const clickedElement = e.target;

  // If clicked element is not editable, clear all persistent flags and hide toolbar
  if (
    !clickedElement.hasAttribute("data-editable") &&
    !clickedElement.hasAttribute("data-deletable-item")
  ) {
    // Clear all persistent flags
    const persistentElements = document.querySelectorAll(
      "[data-editable][data-toolbar-persistent], [data-deletable-item][data-toolbar-persistent]"
    );
    persistentElements.forEach((el) => {
      el.removeAttribute("data-toolbar-persistent");
    });

    // Clear hover timeout and hide toolbar
    if (hoverTimeout) {
      clearTimeout(hoverTimeout);
      hoverTimeout = null;
    }

    lastHoveredElement = null;
    sendElementLeave();
  }
}

// Handle scroll events - hide toolbar when scrolling
function handleScroll() {
  if (!inlineEditEnabled) return;

  // Clear any existing timeout
  if (scrollTimeout) {
    clearTimeout(scrollTimeout);
  }

  // Hide toolbar immediately when scrolling starts
  if (lastHoveredElement) {
    sendElementLeave();
    lastHoveredElement = null;
  }

  // Debounce scroll end detection
  scrollTimeout = setTimeout(() => {
    // Scroll has stopped, allow hover events again
    // The toolbar will reappear when user hovers over an element
  }, 150);
}

// Handle resize events - hide toolbar and recalculate positions
function handleResize() {
  if (!inlineEditEnabled) return;

  // Clear any existing timeout
  if (resizeTimeout) {
    clearTimeout(resizeTimeout);
  }

  // Hide toolbar immediately when resizing
  if (lastHoveredElement) {
    sendElementLeave();
    lastHoveredElement = null;
  }

  // Debounce resize end detection
  resizeTimeout = setTimeout(() => {
    // Resize has stopped, recalculate any visible toolbars
    // The toolbar will reappear when user hovers over an element
  }, 200);
}

// Handle style updates and content updates from parent
window.addEventListener("message", function (event) {
  if (event.origin !== window.origin) return;

  const { type, payload } = event.data;

  if (type === "INIT") {
    iframeId = payload.iframeId;
    inlineEditEnabled = payload.enableInlineEdit;

    // Now that we're initialized, set up everything that needs communication
    if (inlineEditEnabled) {
      initInlineEdit();
    }

    // Initialize page counting now that we can send messages
    setTimeout(() => {
      addPageBoundaries();
      countPages();
    }, 0);
  } else if (type === "INLINE_EDIT_TOGGLE") {
    inlineEditEnabled = payload.enabled;
    if (inlineEditEnabled) {
      initInlineEdit();
    } else {
      cleanupInlineEdit();
    }
  } else if (type === "EDIT_MODE_TOGGLE") {
    // Handle edit mode toggle from parent (from action toolbar)
    handleEditModeToggle(payload.elementId, payload.enabled, payload.pending);
  } else if (type === "HIGHLIGHT_PATHS") {
    highlightPaths = Array.isArray(payload.paths) ? payload.paths : [];
    applyHighlights();
  } else if (type === "TRIGGER_SAVE") {
    // Handle save trigger from parent toolbar
    handleTriggerSave(payload.elementId);
  } else if (type === "TOOLBAR_MOUSE_ENTER") {
    // Handle toolbar mouse enter
    handleToolbarMouseEnter();
  } else if (type === "TOOLBAR_MOUSE_LEAVE") {
    // Handle toolbar mouse leave
    handleToolbarMouseLeave();
  } else if (type === "STYLE_CHANGE") {
    updateStyles(payload.styles, payload.additionalCSS);
  } else if (type === "PAGE_NAVIGATION") {
    scrollToPage(payload.currentPage);
  } else if (type === "CONTENT_UPDATE") {
    updateContent(payload.content);
  }
});

// Update content dynamically
function updateContent(newContent) {
  const contentContainer = document.getElementById("cv-content");
  if (contentContainer && newContent) {
    // An element still being edited (another element's save re-rendered the
    // page) keeps its edit mode and typed text after the update, if its path
    // still holds the same line.
    const editingElement = contentContainer.querySelector('[contenteditable="true"]');
    const editPath = editingElement ? getElementId(editingElement) : null;
    const editing = editingElement
      ? {
          path: editPath,
          typed: editingElement.innerHTML,
          original: editOriginal && editOriginal.path === editPath ? editOriginal : null,
        }
      : null;
    const pendingPath = pendingEditPath;
    pendingEditPath = null;

    // Clean up existing event listeners before updating content
    if (inlineEditEnabled) {
      cleanupInlineEdit();
    }

    contentContainer.innerHTML = newContent;

    // Reinitialize inline editing after content update (only if enabled and initialized)
    if (inlineEditEnabled && iframeId) {
      initInlineEdit();
    }

    applyHighlights();
    if (pendingPath) {
      handleEditModeToggle(pendingPath, true);
    } else if (editing) {
      const element = findElementById(editing.path);
      if (element && editing.original && element.textContent.trim() === editing.original.text) {
        handleEditModeToggle(editing.path, true);
        element.innerHTML = editing.typed;
        placeCaretAtEnd(element);
      } else {
        // Another line is at that path now: the edit ends, as with Escape.
        editOriginal = null;
        sendMessage("EDIT_CANCEL", { elementId: editing.path });
      }
    }

    // Recalculate page count after content change (only if initialized)
    if (iframeId) {
      setTimeout(() => {
        addPageBoundaries();
        countPages();
      }, 0);
    }
  }
}

// Mark the elements Curri changed: an element whose data-path is a changed
// path or sits inside one (a whole new entry).
function applyHighlights() {
  document.querySelectorAll(".curri-changed").forEach((el) => {
    el.classList.remove("curri-changed");
  });
  if (highlightPaths.length === 0) return;
  document.querySelectorAll("[data-path]").forEach((el) => {
    const path = el.getAttribute("data-path");
    if (highlightPaths.some((p) => path === p || path.startsWith(p + "."))) {
      el.classList.add("curri-changed");
    }
  });
}

// Update styles dynamically with batched DOM updates
function updateStyles(styles) {
  // Batch DOM updates for better performance
  requestAnimationFrame(() => {
    if (!styles || typeof styles !== "object") {
      return;
    }

    // Define the correct order for style elements to ensure proper CSS cascade
    // base-styles must come before generated-styles so generated-styles can override
    const styleOrder = [
      "font-imports",
      "a4-constraints",
      "base-styles",
      "generated-styles",
      "inline-editor-styles",
      "page-break-styles",
      "zoom-styles",
      "additional-styles",
    ];

    // Process styles in the correct order
    styleOrder.forEach((id) => {
      if (id in styles) {
        let styleEl = document.getElementById(id);
        if (!styleEl) {
          styleEl = document.createElement("style");
          styleEl.id = id;
          // Insert in order by finding the position based on styleOrder
          const insertBeforeIndex = styleOrder.findIndex((orderId) => orderId === id);
          let insertBefore = null;
          
          // Find the next style element in the order that already exists
          for (let i = insertBeforeIndex + 1; i < styleOrder.length; i++) {
            const nextId = styleOrder[i];
            const nextEl = document.getElementById(nextId);
            if (nextEl) {
              insertBefore = nextEl;
              break;
            }
          }
          
          if (insertBefore) {
            document.head.insertBefore(styleEl, insertBefore);
          } else {
            document.head.appendChild(styleEl);
          }
        }
        styleEl.textContent = styles[id];
      }
    });

    // Handle any styles not in the predefined order (shouldn't happen, but just in case)
    Object.keys(styles).forEach((id) => {
      if (!styleOrder.includes(id)) {
        let styleEl = document.getElementById(id);
        if (!styleEl) {
          styleEl = document.createElement("style");
          styleEl.id = id;
          document.head.appendChild(styleEl);
        }
        styleEl.textContent = styles[id];
      }
    });

    // Trigger layout recalculation after style updates (only if initialized)
    if (iframeId) {
      setTimeout(() => {
        countPages();
      }, 0);
    }
  });
}

// Count pages with simplified height calculation
function countPages() {
  // Don't send messages if not initialized yet
  if (!iframeId) {
    return;
  }

  // Use adjusted page height to match PDF output
  const usablePageHeight = 1070;

  // Get the content container (should be .a4-content)
  const contentContainer =
    document.querySelector(".a4-content") || document.body;
  const contentHeight = contentContainer.scrollHeight;

  // Calculate page count based on actual content height
  const estimatedPages = Math.max(
    1,
    Math.ceil(contentHeight / usablePageHeight)
  );

  // Refresh page boundaries when page count changes
  addPageBoundaries();

  sendMessage("PAGE_COUNT", { totalPages: estimatedPages });
}

// Add visual page boundaries for preview with PDF-accurate dimensions
function addPageBoundaries() {
  // const body = document.body;

  // Adjust page height to match PDF output more precisely
  // PDF shows page break after Education section, preview shows it before
  // Need to increase page height to fit more content per page
  const usablePageHeight = 1070; // Increased from 1000 to fit more content per page

  // Get the content container and calculate pages
  const contentContainer =
    document.querySelector(".a4-content") || document.body;
  const contentHeight = contentContainer.scrollHeight;
  const pageCount = Math.max(1, Math.ceil(contentHeight / usablePageHeight));

  // Remove existing page indicators
  const existingIndicators = document.querySelectorAll(
    ".page-break-indicator, .page-container"
  );
  existingIndicators.forEach((indicator) => indicator.remove());

  // Add page break indicators with improved positioning
  for (let i = 1; i < pageCount; i++) {
    const breakPosition = i * usablePageHeight;

    // Find all block-level elements that could be good insertion points
    const blockElements = Array.from(
      contentContainer.querySelectorAll(
        "div, p, h1, h2, h3, h4, h5, h6, section, article, ul, ol, li"
      )
    );
    let bestElement = null;
    let minDistance = Infinity;

    for (const element of blockElements) {
      const rect = element.getBoundingClientRect();
      const containerRect = contentContainer.getBoundingClientRect();
      const elementTop =
        rect.top - containerRect.top + contentContainer.scrollTop;
      const elementBottom = elementTop + rect.height;

      // Prefer elements that start close to the page break position
      if (
        elementTop >= breakPosition - 20 &&
        elementTop <= breakPosition + 20
      ) {
        const distance = Math.abs(elementTop - breakPosition);
        if (distance < minDistance) {
          minDistance = distance;
          bestElement = element;
        }
      }
      // Also consider elements that span across the page break
      else if (elementTop < breakPosition && elementBottom > breakPosition) {
        const distance = Math.abs(elementTop - breakPosition);
        if (distance < minDistance && minDistance > 50) {
          // Only if we haven't found a better candidate
          minDistance = distance;
          bestElement = element;
        }
      }
    }

    // If we found a suitable element, insert the page break indicator
    if (bestElement && bestElement.parentNode) {
      const pageBreakIndicator = document.createElement("div");
      pageBreakIndicator.className = "page-break-indicator";
      pageBreakIndicator.setAttribute("data-page", String(i + 1));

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
    behavior: "smooth",
  });
}

// Debug function to verify page break accuracy
window.debugPageBreaks = function () {
  // const contentContainer =
  //   document.querySelector(".a4-content") || document.body;
  // const usablePageHeight = 1070;
  // const contentHeight = contentContainer.scrollHeight;
  // const pageCount = Math.max(1, Math.ceil(contentHeight / usablePageHeight));

  // Highlight page break positions
  const indicators = document.querySelectorAll(".page-break-indicator");
  indicators.forEach((indicator) => {
    indicator.style.borderTop = "3px solid red";
    indicator.style.position = "relative";
    indicator.style.zIndex = "1000";
  });
};

// Initialize when DOM is ready
document.addEventListener("DOMContentLoaded", function () {
  // Note: We can't use sendMessage here because iframeId isn't set yet
  // The parent will send INIT after receiving this READY message
  if (window.parent && window.parent !== window) {
    window.parent.postMessage(
      { type: "READY", payload: { timestamp: Date.now() } },
      window.origin
    );
  }

  // Don't initialize anything else until we receive INIT message
});
