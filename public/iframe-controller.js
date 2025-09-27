let isEditing = false;
let currentEditElement = null;
let iframeId = null; // To be initialized
let inlineEditEnabled = false; // Track inline edit state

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

// Initialize inline editing
function initInlineEdit() {
  if (!inlineEditEnabled) return; // Only initialize if enabled

  const editableElements = document.querySelectorAll("[data-editable]");
  editableElements.forEach((element) => {
    element.classList.add("editable-content");
    element.addEventListener("click", handleEditClick);
    element.addEventListener("blur", handleEditBlur);
    element.addEventListener("keydown", handleEditKeydown);
  });
}

// Cleanup inline editing
function cleanupInlineEdit() {
  const editableElements = document.querySelectorAll("[data-editable]");
  editableElements.forEach((element) => {
    element.classList.remove("editable-content");
    element.removeEventListener("click", handleEditClick);
    element.removeEventListener("blur", handleEditBlur);
    element.removeEventListener("keydown", handleEditKeydown);

    // Cancel any active editing
    if (element === currentEditElement) {
      cancelEdit(element);
    }
  });
}

// Handle edit click
function handleEditClick(e) {
  if (!inlineEditEnabled || isEditing) return;

  e.preventDefault();
  const element = e.target;

  if (element.hasAttribute("data-editable")) {
    startEdit(element);
  }
}

// Start editing
function startEdit(element) {
  isEditing = true;
  currentEditElement = element;
  element.classList.add("editing");
  element.contentEditable = "true";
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

  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    finishEdit(e.target);
  } else if (e.key === "Escape") {
    e.preventDefault();
    cancelEdit(e.target);
  }
}

// Finish editing
function finishEdit(element) {
  if (!isEditing || element !== currentEditElement) return;

  isEditing = false;
  element.classList.remove("editing");
  element.contentEditable = "false";

  const newContent = (element.textContent || element.innerHTML).trim();
  // Clean up stored original content
  delete element.dataset.originalContent;

  // Only send message if iframe is properly initialized
  if (iframeId) {
    // Send content change to parent
    sendMessage("CONTENT_CHANGE", {
      value: newContent,
      element: element.outerHTML,
    });
  }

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
  element.classList.remove("editing");
  element.contentEditable = "false";
  currentEditElement = null;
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
    // Check if we're currently editing
    const wasEditing = isEditing;
    const currentEditElementData = currentEditElement
      ? {
          element: currentEditElement,
          originalContent: currentEditElement.dataset.originalContent,
          field: currentEditElement.getAttribute("data-field"),
          section: currentEditElement.getAttribute("data-section"),
        }
      : null;

    contentContainer.innerHTML = newContent;

    // If this is the first content update and we haven't initialized yet, send READY
    if (!iframeId && window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: "READY", payload: { timestamp: Date.now() } },
        window.origin
      );
    }

    // Reinitialize inline editing after content update (only if enabled)
    if (inlineEditEnabled) {
      initInlineEdit();
    }

    // If we were editing, restore the editing state on the corresponding element
    if (wasEditing && currentEditElementData) {
      const newElement = contentContainer.querySelector(
        '[data-field="' +
          currentEditElementData.field +
          '"][data-section="' +
          currentEditElementData.section +
          '"]'
      );
      if (newElement) {
        startEdit(newElement);
        if (currentEditElementData.originalContent) {
          newElement.dataset.originalContent =
            currentEditElementData.originalContent;
        }
      } else {
      }
    }

    // Recalculate page count after content change (only if initialized)
    if (iframeId) {
      setTimeout(() => {
        addPageBoundaries();
        countPages();
      }, 0);
    }
  } else {
  }
}

// Update styles dynamically with batched DOM updates
function updateStyles(styles) {
  // Batch DOM updates for better performance
  requestAnimationFrame(() => {
    if (!styles || typeof styles !== "object") {
      return;
    }

    Object.keys(styles).forEach((id) => {
      let styleEl = document.getElementById(id);
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = id;
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = styles[id];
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
