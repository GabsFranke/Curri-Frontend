let iframeId = null; // To be initialized
let inlineEditEnabled = false; // Track inline edit state
let hoverTimeout = null; // For debouncing hover events
let scrollTimeout = null; // For debouncing scroll events
let resizeTimeout = null; // For debouncing resize events
let lastHoveredElement = null; // Track last hovered element to prevent duplicate events
let toolbarHovered = false; // Track if toolbar is being hovered
let pendingEditPath = null; // Element to edit once the next content update renders it
let editOriginal = null; // { path, html, text } of the element in edit mode, as it was before typing
let suggestions = []; // Curri's pending rewrites ({ path, before }), drawn inside their lines
let suggestionsCanUndo = true; // Undo waits while Curri writes to the CV
const decorated = new Map(); // path -> { element, html, before, settled, accept, undo } of each drawn rewrite
const settling = new Map(); // path -> "accept" | "undo", from the click until the parent drops the change (outlives a content update)
let focusPath = null; // the line (or its change) that gets the focus back after the parent redraws the page
let changeCount = 0; // numbers the ids that describe each drawn rewrite
let contentObserver = null; // sees the content's blocks change size: typing, images loading
const settledSizes = new WeakMap(); // block -> its size once the pages were last laid out
let writing = false; // Curri is writing this CV: no line can be edited
let keywords = []; // the posting's keywords, marked on the page
let rewrites = []; // lines Curri is rewriting or failed to ({ path, status: "pending" | "error", message })
const rewriteMarks = new Map(); // path -> { element, status, message, note } of each line marked
let scenePictures = {}; // the 3D pictures the parent drew, by scene name ({ as, url })
const sceneImages = new WeakMap(); // spot -> the img this script made in it
const sceneStyled = new WeakSet(); // spots whose --scene this script set, so their style attribute is not their own
const SCENE_IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

// Send ready message to parent
function sendMessage(type, payload) {
  if (!iframeId) {
    return;
  }
  window.parent.postMessage(
    { type: type, payload: payload, iframeId: iframeId },
    "*"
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

  // The photo spot: a click asks the parent to add, replace or remove the photo.
  document.querySelectorAll("[data-editable-image]").forEach((image) => {
    image.classList.add("editable-photo");
    image.addEventListener("click", handlePhotoClick);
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

  document.querySelectorAll("[data-editable-image]").forEach((image) => {
    image.classList.remove("editable-photo");
    image.removeEventListener("click", handlePhotoClick);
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
  // A line with a pending change waits for its Accept or Undo, one Curri rewrites for its text.
  if (element.hasAttribute("data-curri-pending") || element.hasAttribute("data-curri-rewriting")) return;
  if (writing) {
    sendMessage("EDIT_BLOCKED", { elementId: getElementId(element) });
    return;
  }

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

// Handle a click on the photo spot - ask the parent to add, replace or remove the photo
function handlePhotoClick(e) {
  if (!inlineEditEnabled) return;

  const image = e.currentTarget;
  const rect = image.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;

  sendMessage("PHOTO_CLICK", {
    bounds: rect.toJSON(),
    // The server renders the user's photo as a JPEG and its grey placeholder as an SVG,
    // so the image's own source says whether there is a photo to replace or remove.
    hasPhoto: (image.getAttribute("src") || "").startsWith("data:image/jpeg"),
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
    
    // A line with a pending change waits for its Accept or Undo, one Curri rewrites for its text.
    if (enabled && (element.hasAttribute("data-curri-pending") || element.hasAttribute("data-curri-rewriting"))) return;

    element.contentEditable = enabled ? "true" : "false";

    if (enabled) {
      // A failed rewrite's message is not part of the line's text.
      clearRewriteMark(elementId);
      editOriginal = { path: elementId, html: element.innerHTML, text: element.textContent.trim() };
      // An empty bullet (a new one) says what goes there.
      if (/\.\d+$/.test(elementId)) element.setAttribute("data-placeholder", "New bullet");
      element.focus();
      placeCaretAtEnd(element);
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

// Put the caret after the element's last character
function placeCaretAtEnd(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

// Where the user's selection sits inside the element, as offsets into its text; null when it is elsewhere.
function selectionIn(element) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) return null;
  const toStart = document.createRange();
  toStart.selectNodeContents(element);
  toStart.setEnd(range.startContainer, range.startOffset);
  const toEnd = document.createRange();
  toEnd.selectNodeContents(element);
  toEnd.setEnd(range.endContainer, range.endOffset);
  return { start: toStart.toString().length, end: toEnd.toString().length };
}

// Selects the text between two offsets, as selectionIn measured them.
function selectInText(element, offsets) {
  const range = document.createRange();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let seen = 0;
  let startSet = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.nodeValue.length;
    if (!startSet && offsets.start <= seen + length) {
      range.setStart(node, offsets.start - seen);
      startSet = true;
    }
    if (startSet && offsets.end <= seen + length) {
      range.setEnd(node, offsets.end - seen);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }
    seen += length;
  }
  placeCaretAtEnd(element);
}

// Handle keyboard events during editing
function handleEditKeydown(e) {
  const element = e.target;

  // Only handle if element is in edit mode
  if (element.contentEditable !== "true") return;

  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendEditSave(element);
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
  sendEditSave(element);
}

// The line's text goes to the parent. A line left as it was says so (`unchanged`),
// so the parent still ends the edit but doesn't save a rewrite of its text (a date's
// displayed "March 2021" is not the stored value).
function sendEditSave(element) {
  const elementId = getElementId(element);
  const content = (element.textContent || element.innerHTML).trim();
  const payload = { elementId: elementId, content: content };
  if (content !== "" && editOriginal && editOriginal.path === elementId && content === editOriginal.text) {
    payload.unchanged = true;
  }
  sendMessage("EDIT_SAVE", payload);
}

// Handle save trigger from parent toolbar
function handleTriggerSave(elementId) {
  const element = findElementById(elementId);
  if (element && element.contentEditable === "true") {
    sendEditSave(element);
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

  // A click anywhere but on the photo spot closes the parent's photo toolbar
  if (!clickedElement.closest("[data-editable-image]")) sendMessage("PAGE_CLICK", {});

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
  if (event.source !== window.parent) return;

  const { type, payload } = event.data || {};

  if (type === "INIT") {
    iframeId = payload.iframeId;
    inlineEditEnabled = payload.enableInlineEdit;

    // Now that we're initialized, set up everything that needs communication
    if (inlineEditEnabled) {
      initInlineEdit();
    }

    // The pages, and the zoom that fits the frame's width (again whenever the frame resizes)
    lastPageCount = 0;
    lastFitZoom = 0;
    announcePages = contentLanded;
    sendFitZoom();
    window.addEventListener("resize", sendFitZoom);
    lastScroll = { x: window.scrollX, y: window.scrollY };
    window.addEventListener("scroll", sendPageScroll, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedulePaginate);
      document.fonts.addEventListener("loadingdone", schedulePaginate);
    }
    observeContent();
    document.addEventListener("animationend", endMotion);
    document.addEventListener("keydown", dropFocusRequest, true);
    document.addEventListener("pointerdown", dropFocusRequest, true);
    schedulePaginate();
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
  } else if (type === "SUGGESTIONS") {
    suggestions = Array.isArray(payload.items) ? payload.items : [];
    suggestionsCanUndo = payload.canUndo !== false;
    applySuggestions();
  } else if (type === "WRITING") {
    keywords = Array.isArray(payload.keywords) ? payload.keywords : [];
    if (!!payload.active !== writing) setWriting(!!payload.active);
    else markKeywords(new Map());
  } else if (type === "REWRITES") {
    rewrites = Array.isArray(payload.items) ? payload.items : [];
    applyRewrites();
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
  } else if (type === "SCENES") {
    scenePictures = payload && payload.pictures && typeof payload.pictures === "object" ? payload.pictures : {};
    applyScenes();
  }
});

// The browser draws the 3D pictures, so they go into the page the way the server's render puts
// them in: an img first in the spot, or --scene on the spot (unless it has a style of its own).
// A spot without a picture is left alone. A content update replaces the spots, so it applies them again.
function applyScenes() {
  const content = document.getElementById("cv-content");
  if (!content) return;
  content.querySelectorAll("[data-scene]").forEach((spot) => {
    const name = spot.getAttribute("data-scene");
    const scene = Object.prototype.hasOwnProperty.call(scenePictures, name) ? scenePictures[name] : null;
    if (!scene || typeof scene.url !== "string" || !SCENE_IMAGE.test(scene.url)) return;
    if (scene.as === "background") {
      if (spot.hasAttribute("style") && !sceneStyled.has(spot)) return;
      spot.style.setProperty("--scene", "url(" + scene.url + ")");
      sceneStyled.add(spot);
      return;
    }
    const made = sceneImages.get(spot);
    if (made && made.parentNode === spot) {
      if (made.getAttribute("src") !== scene.url) made.setAttribute("src", scene.url);
      return;
    }
    const image = document.createElement("img");
    image.className = "cv-scene";
    image.setAttribute("alt", "");
    image.setAttribute("src", scene.url);
    image.setAttribute("style", "display:block;width:100%;height:100%;object-fit:contain");
    spot.insertBefore(image, spot.firstChild);
    sceneImages.set(spot, image);
  });
}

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
          selection: selectionIn(editingElement),
          original: editOriginal && editOriginal.path === editPath ? editOriginal : null,
        }
      : null;
    const pendingPath = pendingEditPath;
    pendingEditPath = null;
    // What the page said, so what Curri just wrote can fade in.
    const earlier = revealBefore(contentContainer);
    decorated.clear();
    rewriteMarks.clear();

    // Clean up existing event listeners before updating content
    if (inlineEditEnabled) {
      cleanupInlineEdit();
    }

    contentContainer.innerHTML = newContent;
    applyScenes();
    contentLanded = announcePages = true;

    // Reinitialize inline editing after content update (only if enabled and initialized)
    if (inlineEditEnabled && iframeId) {
      initInlineEdit();
    }

    applySuggestions();
    applyRewrites();
    const sweeps = reveal(earlier, contentContainer, editing ? editing.path : pendingPath);
    placeSkeleton(earlier);
    markKeywords(sweeps);
    if (pendingPath) {
      handleEditModeToggle(pendingPath, true);
    } else if (editing) {
      const element = findElementById(editing.path);
      if (element && editing.original && element.textContent.trim() === editing.original.text) {
        handleEditModeToggle(editing.path, true);
        element.innerHTML = editing.typed;
        if (editing.selection) selectInText(element, editing.selection);
        else placeCaretAtEnd(element);
      } else {
        // Another line is at that path now: the edit ends, as with Escape. The reason tells the
        // workspace the text typed here was dropped by a change from outside.
        editOriginal = null;
        sendMessage("EDIT_CANCEL", { elementId: editing.path, reason: "content-changed" });
      }
    }

    schedulePaginate();
  }
}

// ---- Curri rewriting a line ----

// A line Curri is rewriting shimmers and can't be edited; one whose rewrite
// failed says so at its end, with Retry. A line being edited is left alone.
function applyRewrites() {
  const wanted = new Map(rewrites.map((item) => [item.path, item]));
  rewriteMarks.forEach((mark, path) => {
    const item = wanted.get(path);
    if (item && mark.element.isConnected && item.status === mark.status && item.message === mark.message) return;
    clearRewriteMark(path);
  });
  wanted.forEach((item, path) => {
    if (rewriteMarks.has(path)) return;
    const element = findElementById(path);
    if (element && element.contentEditable !== "true") markRewrite(element, item);
  });
  schedulePaginate();
}

function markRewrite(element, item) {
  const mark = { element: element, status: item.status, message: item.message, note: null };
  if (item.status === "pending") {
    element.setAttribute("data-curri-rewriting", "");
    element.setAttribute("aria-busy", "true");
  } else {
    const note = document.createElement("span");
    note.className = "curri-rewrite-error";
    note.setAttribute("contenteditable", "false");
    const text = document.createElement("span");
    text.setAttribute("aria-live", "polite");
    text.textContent = item.message || "Curri couldn't rewrite this line.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "curri-retry";
    retry.textContent = "Retry";
    retry.addEventListener("click", (event) => {
      event.stopPropagation();
      sendMessage("REWRITE_ACTION", { path: item.path, action: "retry" });
    });
    note.append(text, retry);
    element.append(note);
    mark.note = note;
  }
  rewriteMarks.set(item.path, mark);
}

function clearRewriteMark(path) {
  const mark = rewriteMarks.get(path);
  if (!mark) return;
  rewriteMarks.delete(path);
  mark.element.removeAttribute("data-curri-rewriting");
  mark.element.removeAttribute("aria-busy");
  if (mark.note) mark.note.remove();
}

// ---- Curri's changes on the page ----

// Curri's rewrites, drawn inside their lines: the old text struck through,
// the new text marked, then Accept and Undo. A pending line can't be edited.
// Each decorated line keeps its own markup, put back once the change settles.
function applySuggestions() {
  const wanted = new Map(suggestions.map((item) => [item.path, item]));
  decorated.forEach((entry, path) => {
    if (wanted.has(path) && entry.element.isConnected) return;
    decorated.delete(path);
    if (!entry.element.isConnected) return;
    if (entry.settled) {
      restoreLine(entry);
      return;
    }
    // Settled from outside (Accept all): folds away like an Accept, unless an Undo
    // was already folding it (a content update between the click and the end of the fold).
    entry.settled = settling.get(path) || "accept";
    entry.element.classList.add(entry.settled === "undo" ? "curri-undoing" : "curri-accepting");
    afterMotion(() => restoreLine(entry));
  });
  // The parent has dropped these: nothing is folding any more.
  settling.forEach((action, path) => {
    if (!wanted.has(path)) settling.delete(path);
  });
  wanted.forEach((item, path) => {
    const entry = decorated.get(path);
    if (entry) {
      setUndoState(entry);
      return;
    }
    const element = findElementById(path);
    // The page still says what it said before the rewrite: drawing it now would show the
    // old text as added. The change is drawn once the page with the new text lands.
    if (element && element.contentEditable !== "true" && !sameText(element.textContent, lineText(item.before))) {
      decorateLine(element, item);
    }
  });
  restoreFocus();
  schedulePaginate();
}

function decorateLine(element, item) {
  const entry = { element: element, html: element.innerHTML, before: item.before, settled: null };
  const id = ++changeCount;
  element.setAttribute("data-curri-pending", "");
  const del = document.createElement("del");
  del.className = "curri-del";
  del.id = "curri-del-" + id;
  // The old text as plain text: "<5 years" stays as typed.
  del.append(hiddenLabel("Removed: "), lineText(item.before));
  const ins = document.createElement("ins");
  ins.className = "curri-ins";
  ins.id = "curri-ins-" + id;
  ins.innerHTML = entry.html;
  ins.prepend(hiddenLabel("Added: "));
  const review = document.createElement("span");
  review.className = "curri-review";
  review.setAttribute("contenteditable", "false");
  const accept = document.createElement("button");
  accept.type = "button";
  accept.className = "curri-accept";
  accept.textContent = "Accept";
  const undo = document.createElement("button");
  undo.type = "button";
  undo.className = "curri-undo";
  undo.textContent = "Undo";
  [accept, undo].forEach((button) => button.setAttribute("aria-describedby", del.id + " " + ins.id));
  review.append(accept, undo);
  // The word joiner keeps the buttons on the line of the text's last word.
  element.replaceChildren(del, document.createTextNode(" "), ins, document.createTextNode("\u2060"), review);
  accept.addEventListener("click", (event) => {
    event.stopPropagation();
    settleSuggestion(item.path, "accept");
  });
  undo.addEventListener("click", (event) => {
    event.stopPropagation();
    // Undo waits while Curri writes (aria-disabled keeps the button focusable).
    if (undo.getAttribute("aria-disabled") === "true") return;
    settleSuggestion(item.path, "undo");
  });
  entry.accept = accept;
  entry.undo = undo;
  decorated.set(item.path, entry);
  setUndoState(entry);
  // A content update between a click and the end of its fold redraws the line: it stays folded.
  const folding = settling.get(item.path);
  if (folding) {
    entry.settled = folding;
    element.classList.add(folding === "accept" ? "curri-accepting" : "curri-undoing");
  }
}

// Text only screen readers get: what was removed and what was added.
function hiddenLabel(text) {
  const label = document.createElement("span");
  label.className = "curri-sr";
  label.textContent = text;
  return label;
}

// Undo waits while Curri writes to the CV.
function setUndoState(entry) {
  entry.undo.setAttribute("aria-disabled", suggestionsCanUndo ? "false" : "true");
  entry.undo.title = suggestionsCanUndo ? "" : "Undo is available when Curri finishes";
}

// Accept folds the old text away, Undo Curri's; the parent hears once the motion ends.
function settleSuggestion(path, action) {
  const entry = decorated.get(path);
  if (!entry || entry.settled) return;
  entry.settled = action;
  settling.set(path, action);
  entry.element.classList.add(action === "accept" ? "curri-accepting" : "curri-undoing");
  // The focus moves on to the next change at once; the page redraws after the action.
  focusPath = nextPending(path) || path;
  focusTarget(focusPath);
  afterMotion(() => sendMessage("SUGGESTION_ACTION", { path: path, action: action }));
}

// The path of the pending change after this one in the page, else the first before it.
function nextPending(path) {
  const current = decorated.get(path);
  const others = Array.from(decorated.entries())
    .filter(([otherPath, entry]) => otherPath !== path && !entry.settled && entry.element.isConnected)
    .sort((a, b) => (a[1].element.compareDocumentPosition(b[1].element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const after = others.find(([, entry]) => current.element.compareDocumentPosition(entry.element) & Node.DOCUMENT_POSITION_FOLLOWING);
  const next = after || others[0];
  return next ? next[0] : null;
}

// Accept of a pending change, or the line itself once none is left.
function focusTarget(path) {
  const entry = decorated.get(path);
  if (entry && !entry.settled) {
    entry.accept.focus({ preventScroll: true });
    return;
  }
  const line = findElementById(path);
  if (line) {
    line.setAttribute("tabindex", "-1");
    line.focus({ preventScroll: true });
  }
}

// The page was redrawn and the focus fell to the body: put it where the last action sent it.
function restoreFocus() {
  if (focusPath === null) return;
  const active = document.activeElement;
  if (active && active !== document.body && active.isConnected) return;
  focusTarget(focusPath);
}

// Any key or click after the action is the user's own: no more focus to give back.
function dropFocusRequest() {
  focusPath = null;
}

// The line as it reads once settled: Curri's markup, or the old text after Undo
// (the content update that follows renders it the template's way).
function restoreLine(entry) {
  const element = entry.element;
  if (!element.isConnected) return;
  element.classList.remove("curri-accepting", "curri-undoing");
  element.removeAttribute("data-curri-pending");
  if (entry.settled === "undo") element.textContent = lineText(entry.before);
  else element.innerHTML = entry.html;
  schedulePaginate();
}

// Descriptions are stored as HTML (Curri's summary is one or more <p>); every other
// line is plain text, which may hold a "<" ("<5 years", "C<->D") that is not markup.
const MARKUP = /<\/?(?:p|br|ul|ol|li|b|i|u|em|strong|a|span|div|h[1-6])(?:\s[^<>]*)?\/?>/i;

function sameText(a, b) {
  const plain = (text) => String(text).replace(/\s+/g, " ").trim();
  return plain(a) === plain(b);
}

function lineText(value) {
  const text = String(value);
  if (!MARKUP.test(text)) return text;
  const template = document.createElement("template");
  template.innerHTML = text;
  return template.content.textContent;
}

function prefersReducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Runs `done` once the theme's base motion has played (at once under reduced motion).
function afterMotion(done) {
  const ms = prefersReducedMotion()
    ? 0
    : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--curri-base")) || 0;
  if (ms > 0) setTimeout(done, ms);
  else done();
}

// While Curri writes the CV: the sections still to come shimmer after the
// last one, and no line can be edited. When it stops, the skeleton fades out
// where it stood.
function setWriting(active) {
  const fading = !active && !prefersReducedMotion() ? skeletonRects() : [];
  writing = active;
  document.body.classList.toggle("curri-writing", active);
  if (active) {
    skeletonEpoch = performance.now();
  } else {
    revealing.clear();
    blocks.clear();
    skeletonMoved = -Infinity;
    skeletonAnchor = null;
  }
  placeSkeleton(null);
  fadeOutSkeletons(fading);
  schedulePaginate();
}

function skeletonRects() {
  return Array.from(document.querySelectorAll("#cv-content .curri-skeleton")).map((block) => block.getBoundingClientRect());
}

// The skeleton after the last section. Its pulse keeps its phase when it is drawn
// again; when the lines above it changed (`earlier`, an update), it moved: it fades
// out where it stood and in again where it is now.
function placeSkeleton(earlier) {
  document.querySelectorAll(".curri-skeleton").forEach((element) => element.remove());
  const content = document.getElementById("cv-content");
  if (!writing || !content) return;
  const sections = content.querySelectorAll("section, .cv-section");
  const last = sections[sections.length - 1];
  const host = last ? last.parentNode : content.querySelector(".cv-container") || content;
  const next = last ? last.nextSibling : null;
  const motion = pageMotion();
  const now = performance.now();
  const anchor = leafLines(host)
    .map((line) => line.getAttribute("data-path") + "\u0001" + line.textContent.trim())
    .join("\u0002");
  if (earlier && skeletonAnchor !== null && anchor !== skeletonAnchor) {
    skeletonMoved = now;
    fadeOutSkeletons(earlier.skeletons);
  }
  skeletonAnchor = anchor;
  const pulse = motion.pulse > 0 ? -Math.round((now - skeletonEpoch) % motion.pulse) + "ms" : "0ms";
  const moved = now - skeletonMoved;
  for (let i = 0; i < 2; i++) {
    const block = document.createElement("div");
    block.className = "curri-skeleton";
    block.setAttribute("aria-hidden", "true");
    block.style.animationDelay = pulse;
    if (moved < motion.reveal) {
      block.classList.add("curri-skeleton-in");
      block.style.animationDelay = -Math.round(moved) + "ms, " + pulse;
    }
    host.insertBefore(block, next);
  }
}

// The section a path belongs to: "experience.0.highlights.1" and
// "section_metadata.experience.title" are both "experience".
function sectionKey(path) {
  const parts = path.split(".");
  return parts[0] === "section_metadata" ? parts[1] : parts[0];
}

// ---- The reveal while Curri writes ----
//
// Every update redraws the whole CV, so what Curri wrote is known by its text,
// not its element: a line (a [data-path] element with none inside it) is new
// when its section had fewer lines with that text before the update, or when it
// sits in an entry that just appeared. The highest block holding only new lines
// of one section fades in with a slight rise and a blur clearing, its lines
// rising one after another; a later update picks each motion up where it was (a
// negative delay), so nothing already there plays again. A block never grows
// into the page's layout (the container, a column). A new line's keywords sweep
// in once it has settled, and the skeleton where the text appears fades out
// under it. The line being edited stays out of all of it.
const STAGGER_STEPS = 16; // later lines come in with the last step
const revealing = new Map(); // line key -> { start, settle, block, own } of each line still moving
const blocks = new Map(); // block key -> start of each block still fading in
let skeletonMoved = -Infinity; // when the skeleton last moved down under new text
let skeletonAnchor = null; // the lines above the skeleton when it was last drawn
let skeletonEpoch = 0; // when the skeleton first showed, for the phase of its pulse
let settleTimer = null;
// The page's layout, which a block never grows into (a column without one of these
// names is found by its parent laying out a row).
const LAYOUT = ".cv-container, main, aside, .cv-main, .main-content, [class*='column'], [class*='sidebar']";
const MOTIONS = ["curri-reveal", "curri-reveal-line", "curri-sweep"];

// The page's own motions in ms (StyleGenerator's PAGE_MOTION), from the CSS variables its
// styles set; without them nothing reveals.
function pageMotion() {
  const style = getComputedStyle(document.documentElement);
  const ms = (name) => parseFloat(style.getPropertyValue("--curri-" + name)) || 0;
  return { reveal: ms("reveal"), stagger: ms("stagger"), sweep: ms("sweep"), pulse: ms("pulse") };
}

// The lines in `root`, and `root` itself when it is one (a block can be a single line).
function leafLines(root) {
  const candidates = Array.from(root.querySelectorAll("[data-path]"));
  if (root.hasAttribute("data-path")) candidates.unshift(root);
  return candidates.filter((element) => !element.querySelector("[data-path]") && element.textContent.trim());
}

// Each line's key: its section, its text, and which time that text comes up in the
// section (two entries can hold the same line).
function lineKeys(lines) {
  const seen = new Map();
  const keys = new Map();
  lines.forEach((line) => {
    const text = sectionKey(line.getAttribute("data-path")) + "\u0001" + line.textContent.trim();
    const count = seen.get(text) || 0;
    seen.set(text, count + 1);
    keys.set(line, text + "\u0003" + count);
  });
  return keys;
}

// The lines that take part in the reveal: not the one being edited.
function revealLines(content, editPath) {
  return leafLines(content).filter(
    (line) => line.contentEditable !== "true" && (!editPath || line.getAttribute("data-path") !== editPath)
  );
}

// What the page says before an update, to tell what Curri just wrote (null: nothing reveals).
function revealBefore(content) {
  if (!writing || prefersReducedMotion() || pageMotion().reveal <= 0) return null;
  const items = Array.from(content.querySelectorAll("[data-deletable-item][data-path]"), (item) =>
    item.getAttribute("data-path")
  );
  return {
    lines: new Set(lineKeys(revealLines(content, null)).values()),
    items: new Set(items),
    skeletons: skeletonRects(),
  };
}

// The template's own animation on an element: it is left to run, never replaced by ours.
function ownMotion(element) {
  if (MOTIONS.some((name) => element.classList.contains(name))) return false;
  const name = getComputedStyle(element).animationName;
  return !!name && name !== "none";
}

function animate(element, className, delay) {
  element.classList.add(className);
  element.style.animationDelay = Math.round(delay) + "ms";
}

// Starts the motion of what is new since `earlier` and picks up what is still moving,
// leaving out the line at `editPath`. Returns the lines whose keywords sweep in, with
// when each sweep starts.
function reveal(earlier, content, editPath) {
  const sweeps = new Map();
  if (!earlier) return sweeps;
  const motion = pageMotion();
  const now = performance.now();
  revealing.forEach((entry, key) => {
    if (now > entry.settle + motion.sweep) revealing.delete(key);
  });
  blocks.forEach((start, key) => {
    if (now > start + motion.reveal) blocks.delete(key);
  });

  const lines = revealLines(content, editPath);
  const keys = lineKeys(lines);
  // Each element's lines, block key, whether a block can grow into it, and whether it
  // animates on its own, worked out once per update.
  const linesOf = new Map();
  const keyOf = new Map();
  const growable = new Map();
  const animated = new Map();
  const leaves = (element) => {
    if (!linesOf.has(element)) linesOf.set(element, leafLines(element).filter((line) => keys.has(line)));
    return linesOf.get(element);
  };
  const blockKey = (element) => {
    if (!keyOf.has(element)) keyOf.set(element, leaves(element).map((line) => keys.get(line)).join("\u0002"));
    return keyOf.get(element);
  };
  const busy = (element) => {
    if (!animated.has(element)) animated.set(element, ownMotion(element));
    return animated.get(element);
  };
  const canGrowInto = (element) => {
    if (!element || element === content) return false;
    if (!growable.has(element)) growable.set(element, !busy(element) && !isLayout(element));
    return growable.get(element);
  };
  const every = (element, test) => {
    for (const line of leaves(element)) if (!test(line)) return false;
    return true;
  };

  const newItem = (line) => {
    const item = line.closest("[data-deletable-item][data-path]");
    return !!item && content.contains(item) && !earlier.items.has(item.getAttribute("data-path"));
  };
  const fresh = new Set(lines.filter((line) => !earlier.lines.has(keys.get(line)) || newItem(line)));
  const sectionOf = (line) => sectionKey(line.getAttribute("data-path"));
  // Each block starts with its first line's place in the page; its lines follow it one by one.
  let step = 0;
  const targets = new Map(); // block -> { start, lines }
  fresh.forEach((line) => {
    const section = sectionOf(line);
    let block = line;
    while (
      canGrowInto(block.parentElement) &&
      every(block.parentElement, (other) => fresh.has(other) && sectionOf(other) === section)
    ) {
      block = block.parentElement;
    }
    let target = targets.get(block);
    if (!target) {
      target = { start: now + Math.min(step, STAGGER_STEPS) * motion.stagger, lines: 0 };
      targets.set(block, target);
      blocks.set(blockKey(block), target.start);
    }
    const start = target.start + Math.min(target.lines++, STAGGER_STEPS) * motion.stagger;
    revealing.set(keys.get(line), { start: start, settle: start + motion.reveal, block: target.start, own: block === line });
    step++;
  });

  // The blocks still fading in (this update's and earlier ones'), then the lines inside them.
  // Wrappers holding the same lines are one block: only the outermost fades. A line whose
  // block changed under it (a line joined it) fades on from that block's start, with the
  // highest wrapper of lines from the same block.
  const faded = new Set();
  lines.forEach((line) => {
    const entry = revealing.get(keys.get(line));
    if (!entry) return;
    let block = null;
    let start;
    for (let element = line; element; element = canGrowInto(element.parentElement) ? element.parentElement : null) {
      const blockStart = blocks.get(blockKey(element));
      if (blockStart !== undefined) {
        block = element;
        start = blockStart;
      }
    }
    if (!block && entry.block + motion.reveal > now) {
      block = line;
      start = entry.block;
      const sameBlock = (other) => {
        const otherEntry = revealing.get(keys.get(other));
        return !!otherEntry && otherEntry.block === entry.block;
      };
      while (canGrowInto(block.parentElement) && every(block.parentElement, sameBlock)) block = block.parentElement;
      blocks.set(blockKey(block), start);
    }
    if (block && !faded.has(block) && !busy(block)) {
      faded.add(block);
      animate(block, "curri-reveal", start - now);
    }
  });
  let settled = now;
  lines.forEach((line) => {
    const entry = revealing.get(keys.get(line));
    if (!entry) return;
    if (entry.settle > now && !entry.own && !busy(line)) {
      // A line fading on as its own block keeps its own rise too: both motions, both delays.
      const delay = Math.round(entry.start - now) + "ms";
      line.style.animationDelay = faded.has(line) ? line.style.animationDelay + ", " + delay : delay;
      line.classList.add("curri-reveal-line");
    }
    settled = Math.max(settled, entry.settle);
    sweeps.set(line, entry.settle);
  });

  // The pages were laid out with lines still rising: once the last one settles, again.
  if (settled > now) {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(schedulePaginate, settled - now);
  }
  return sweeps;
}

// Whether a block may not grow into `element`: the container, or a column of the page.
function isLayout(element) {
  if (element.matches(LAYOUT)) return true;
  const parent = element.parentElement;
  if (!parent || !element.querySelector("section, .cv-section")) return false;
  const style = getComputedStyle(parent);
  return style.display.endsWith("grid") || (style.display.endsWith("flex") && !style.flexDirection.startsWith("column"));
}

// The skeleton blocks where the new text appears fade out over it.
function fadeOutSkeletons(rects) {
  const pageElement = document.querySelector(".a4-page");
  if (!pageElement || rects.length === 0) return;
  const origin = pageElement.getBoundingClientRect();
  rects.forEach((rect) => {
    const ghost = document.createElement("div");
    ghost.className = "curri-skeleton-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.top = (rect.top - origin.top) / pageScale + "px";
    ghost.style.left = (rect.left - origin.left) / pageScale + "px";
    ghost.style.width = rect.width / pageScale + "px";
    ghost.style.height = rect.height / pageScale + "px";
    pageElement.appendChild(ghost);
  });
}

// A motion that ended leaves the element as it was (no class, no delay); a faded skeleton
// goes. An element with two motions keeps the other one, with its delay.
function endMotion(event) {
  const element = event.target;
  if (!(element instanceof Element)) return;
  if (event.animationName === "curri-ghost-out") {
    element.remove();
    return;
  }
  const className = MOTIONS.find((name) => name === event.animationName);
  if (!className || !element.classList.contains(className)) return;
  const delays = element.style.animationDelay.split(",");
  const both = element.classList.contains("curri-reveal") && element.classList.contains("curri-reveal-line");
  element.classList.remove(className);
  element.style.animationDelay = both && delays.length > 1 ? delays[className === "curri-reveal" ? 1 : 0].trim() : "";
}

// The posting's keywords, marked in the CV's text; those in the lines of `sweeps` sweep in
// when their line settles.
function markKeywords(sweeps) {
  const content = document.getElementById("cv-content");
  if (!content || keywords.length === 0) return;
  const words = keywords
    .filter((word) => typeof word === "string" && word.trim())
    .map((word) => word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .sort((a, b) => b.length - a.length);
  if (words.length === 0) return;
  const pattern = new RegExp("(^|[^\\p{L}\\p{N}])(" + words.join("|") + ")(?=$|[^\\p{L}\\p{N}])", "giu");
  const nodes = [];
  content.querySelectorAll("[data-editable]").forEach((line) => {
    if (line.contentEditable === "true") return;
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement.closest("mark, del, .curri-review, .curri-sr")) nodes.push(node);
    }
  });
  const now = performance.now();
  nodes.forEach((node) => {
    const text = node.nodeValue;
    pattern.lastIndex = 0;
    if (!pattern.test(text)) return;
    pattern.lastIndex = 0;
    const sweep = sweeps.get(node.parentElement.closest("[data-path]"));
    const fragment = document.createDocumentFragment();
    let from = 0;
    let match;
    while ((match = pattern.exec(text))) {
      const start = match.index + match[1].length;
      fragment.append(text.slice(from, start));
      const mark = document.createElement("mark");
      mark.className = "curri-kw";
      mark.textContent = match[2];
      if (sweep !== undefined) animate(mark, "curri-sweep", sweep - now);
      fragment.append(mark);
      from = start + match[2].length;
    }
    fragment.append(text.slice(from));
    node.replaceWith(fragment);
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

    // The styles move the content: the pages flow again.
    schedulePaginate();
  });
}

// ---- Pages ----
//
// The content flows over A4 sheets the way the PDF prints it: whatever does
// not fit above a sheet's bottom margin moves to the next sheet, pushed down
// by a spacer. The PDF's rules come from the page's own CSS: an element with
// `break-inside: avoid` (an entry, unless entry breaks are on) moves whole, a
// heading (`break-after: avoid`) moves with what follows it, and a short row
// (a flex row or grid) moves whole; a list item, a paragraph or any block
// without blocks inside it is one line of the flow. The sheets, the gaps
// between them and their "Page N" labels are drawn around the content.

const MM = 96 / 25.4;
const SHEET_HEIGHT_PX = 297 * MM;
const SHEET_WIDTH_PX = 210 * MM;
// The body's side padding (around the sheets, zoomed with them).
const PAGE_SIDE_PX = 16;
// The fit-to-width zoom stays between these.
const FIT_MIN = 0.4;
const FIT_MAX = 1;
const MAX_PAGES = 30;
const EPSILON = 0.5;

let paginateFrame = null;
let lastPageCount = 0;
let lastFitZoom = 0;
// Content landed that the parent has not heard a settled PAGE_COUNT for. The parent shows the page
// on it, so it is sent once the content is laid out and its fonts have loaded, even if the count did not change.
let contentLanded = false;
let announcePages = false;
// Rect units per CSS px of the page (the zoom), and the page's top, while paginating.
let pageScale = 1;
let pageTop = 0;

function schedulePaginate() {
  if (paginateFrame !== null || typeof window.requestAnimationFrame !== "function") return;
  paginateFrame = window.requestAnimationFrame(() => {
    paginateFrame = null;
    paginate();
  });
}

// The content changes size without a message from the parent (typing in a line,
// an image loading, a layout that settles after the pages were laid out): the pages
// flow again. Every block the pages are laid out from is watched, not the content
// alone: the container spans every sheet, so the content keeps its size when a block
// inside shrinks, or grows within the last sheet. A pass moves sizes once (its
// spacers, pushes and the container's height), and the sizes it leaves are recorded,
// so they are not a change.
function observeContent() {
  const content = document.getElementById("cv-content");
  if (contentObserver || !content || typeof ResizeObserver !== "function") return;
  contentObserver = new ResizeObserver((entries) => {
    if (entries.some((entry) => sizeChanged(entry.target))) schedulePaginate();
  });
  contentObserver.observe(content);
}

// The size layout gives a block. For an HTML element a transform (an animation) does not change it.
function layoutSize(element) {
  if (element instanceof HTMLElement) return { width: element.offsetWidth, height: element.offsetHeight };
  const rect = element.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

// A block's width moves the pages only through its height (a template's bar growing wider
// is no change); the content's width is the frame's, so it counts.
function sizeChanged(element) {
  const settled = settledSizes.get(element);
  if (!settled) return true;
  const size = layoutSize(element);
  return (
    Math.abs(size.height - settled.height) > EPSILON ||
    (settled.width !== undefined && Math.abs(size.width - settled.width) > EPSILON)
  );
}

// After a pass: the content and its blocks, at the sizes the pass left them. Blocks a
// content update removed are no longer watched.
function watchBlocks(content) {
  if (!contentObserver) return;
  contentObserver.disconnect();
  const watch = (element) => {
    const size = layoutSize(element);
    settledSizes.set(element, element === content ? size : { height: size.height });
    contentObserver.observe(element);
    flowChildren(element).forEach(watch);
  };
  watch(content);
}

function paginate() {
  const pageElement = document.querySelector(".a4-page");
  const content = document.getElementById("cv-content");
  if (!pageElement || !content) return;
  clearPages(pageElement, content);

  const geometry = pageGeometry(pageElement);
  pageScale = geometry.scale;
  pageTop = pageElement.getBoundingClientRect().top;
  const stride = geometry.sheet + geometry.gap;
  const room = geometry.sheet - geometry.top - geometry.bottom;
  const contentHeight = room > 0 ? room : geometry.sheet;

  let pages = 1;
  for (let index = 0; index < MAX_PAGES; index++) {
    const page = {
      top: index * stride + geometry.top,
      limit: index * stride + geometry.sheet - geometry.bottom,
      next: (index + 1) * stride + geometry.top,
      content: contentHeight,
    };
    for (let pushes = 0; pushes < 200 && pushOne(content, page); pushes++);
    if (contentBottom(content) <= page.limit + EPSILON) break;
    pages = index + 2;
  }

  // The sheets take the template's page colour, when it has one, else the paper's.
  const container = content.querySelector(".cv-container");
  const fill = container ? getComputedStyle(container).backgroundColor : "";
  pageElement.style.backgroundColor = fill && fill !== "transparent" && !/^rgba\(.*,\s*0\)$/.test(fill) ? fill : "";
  const total = drawSheets(pageElement, pages, geometry);
  // The template's decorations are placed against its container (`bottom: 0` is the page's
  // bottom corner in the PDF): the container spans every sheet, so they stay at the corners
  // of the first and last sheet instead of landing where the content happens to end.
  if (container) container.style.minHeight = total + "px";
  watchBlocks(content);
  const fontsSettled = !document.fonts || document.fonts.status !== "loading";
  if (announcePages ? fontsSettled : pages !== lastPageCount) {
    // `settled`: the content is on the sheets and its fonts are in, so the page will not move again.
    const settled = contentLanded && fontsSettled;
    if (settled) announcePages = false;
    lastPageCount = pages;
    sendMessage("PAGE_COUNT", { totalPages: pages, settled: settled });
  }
}

function clearPages(pageElement, content) {
  content.querySelectorAll(".curri-page-gap").forEach((spacer) => spacer.remove());
  content.querySelectorAll("[data-curri-push]").forEach((element) => {
    element.style.marginTop = element.getAttribute("data-curri-push");
    element.removeAttribute("data-curri-push");
  });
  pageElement
    .querySelectorAll(":scope > .curri-sheet, :scope > .curri-page-band, :scope > .curri-page-label, :scope > .curri-page-rule")
    .forEach((element) => element.remove());
  pageElement.style.minHeight = "";
  const container = content.querySelector(".cv-container");
  if (container) container.style.minHeight = "";
}

// The sheet, the gap between sheets and the page margins, in rect units.
function pageGeometry(pageElement) {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;left:0;top:0;width:0;visibility:hidden;pointer-events:none";
  pageElement.appendChild(probe);
  const measure = (height) => {
    probe.style.height = height;
    return probe.getBoundingClientRect().height;
  };
  const sheet = measure("297mm");
  const geometry = {
    scale: sheet > 0 ? sheet / SHEET_HEIGHT_PX : 1,
    sheet: sheet > 0 ? sheet : SHEET_HEIGHT_PX,
    gap: measure("var(--curri-page-gap, 0px)"),
    top: measure("var(--curri-page-mt, 15mm)"),
    bottom: measure("var(--curri-page-mb, 15mm)"),
  };
  probe.remove();
  return geometry;
}

function box(element) {
  const rect = element.getBoundingClientRect();
  return { top: rect.top - pageTop, bottom: rect.bottom - pageTop, height: rect.height };
}

const BLOCK_DISPLAYS = ["block", "flex", "grid", "table", "list-item", "flow-root", "table-row", "table-row-group"];

// The children that take part in the flow: blocks, not spacers, positioned or hidden elements.
function flowChildren(element) {
  return Array.from(element.children).filter((child) => {
    if (child.classList.contains("curri-page-gap")) return false;
    const style = getComputedStyle(child);
    return BLOCK_DISPLAYS.includes(style.display) && style.position !== "absolute" && style.position !== "fixed";
  });
}

function previousInFlow(element) {
  const siblings = element.parentElement ? flowChildren(element.parentElement) : [];
  const index = siblings.indexOf(element);
  return index > 0 ? siblings[index - 1] : null;
}

function isRow(style) {
  return (
    ((style.display === "flex" || style.display === "inline-flex") && !String(style.flexDirection).startsWith("column")) ||
    style.display === "grid" ||
    style.display === "inline-grid" ||
    style.display === "table-row"
  );
}

// One unit of the flow: it moves to the next sheet whole.
function isAtomic(element, height, contentHeight) {
  if (flowChildren(element).length === 0) return true;
  const style = getComputedStyle(element);
  const avoid = style.breakInside === "avoid" || style.breakInside === "avoid-page" || style.pageBreakInside === "avoid";
  // Too tall for a sheet: it breaks inside after all (the PDF does too). A tall row is columns.
  if (avoid) return height <= contentHeight;
  if (isRow(style)) return height <= contentHeight / 2;
  return false;
}

function keepsWithNext(element, depth) {
  const style = getComputedStyle(element);
  if (/^H[1-6]$/.test(element.tagName) || style.breakAfter === "avoid" || style.breakAfter === "avoid-page" || style.pageBreakAfter === "avoid") {
    return true;
  }
  const children = flowChildren(element);
  return (depth || 0) < 3 && children.length > 0 && keepsWithNext(children[children.length - 1], (depth || 0) + 1);
}

// A column with `box-decoration-break: clone` repeats its padding on every sheet the
// PDF prints it on, so inside it the sheet starts and ends that much further in.
// Its top and bottom borders repeat the same way.
function insideClones(element, page) {
  let top = 0;
  let bottom = 0;
  for (let at = element; at && at.id !== "cv-content"; at = at.parentElement) {
    const style = getComputedStyle(at);
    if (style.boxDecorationBreak === "clone" || style.webkitBoxDecorationBreak === "clone") {
      top += ((parseFloat(style.paddingTop) || 0) + (parseFloat(style.borderTopWidth) || 0)) * pageScale;
      bottom += ((parseFloat(style.paddingBottom) || 0) + (parseFloat(style.borderBottomWidth) || 0)) * pageScale;
    }
  }
  if (top === 0 && bottom === 0) return page;
  return {
    top: page.top + top,
    limit: page.limit - bottom,
    next: page.next + top,
    content: page.content - top - bottom,
  };
}

// Moves the first unit that crosses the page's bottom margin to the next sheet; false when none does.
function pushOne(container, sheet) {
  const page = insideClones(container, sheet);
  for (const child of flowChildren(container)) {
    const childBox = box(child);
    if (childBox.bottom <= page.limit + EPSILON || childBox.top >= page.next - EPSILON) continue;
    if (isAtomic(child, childBox.height, page.content)) {
      // First on its sheet and still too tall: it stays.
      if (childBox.top <= page.top + EPSILON) continue;
      pushDown(keptWithPrevious(child, page), page);
      return true;
    }
    if (pushOne(child, sheet)) return true;
  }
  return false;
}

// What moves with the unit: the block it starts (when it is a first child)
// and the headings right before it.
function keptWithPrevious(element, page) {
  let target = element;
  for (let guard = 0; guard < 20; guard++) {
    while (!previousInFlow(target)) {
      const parent = target.parentElement;
      if (!parent || parent.id === "cv-content" || isRow(getComputedStyle(parent)) || box(parent).top <= page.top + EPSILON) break;
      target = parent;
    }
    const previous = previousInFlow(target);
    if (!previous || !keepsWithNext(previous)) return target;
    const previousBox = box(previous);
    if (previousBox.top <= page.top + EPSILON || previousBox.height > page.content / 3) return target;
    target = previous;
  }
  return target;
}

function pushDown(element, page) {
  const distance = page.next - box(element).top;
  if (distance <= 0) return;
  if (isRow(getComputedStyle(element.parentElement))) {
    // A spacer would sit beside it: its margin moves it instead. Pushed a second time in
    // one pass it keeps the margin saved the first time, or clearing would leave a push
    // behind and every later pass would add to it, dropping the content page by page.
    if (!element.hasAttribute("data-curri-push")) element.setAttribute("data-curri-push", element.style.marginTop);
    element.style.marginTop = "calc(" + getComputedStyle(element).marginTop + " + " + distance / pageScale + "px)";
    return;
  }
  const spacer = document.createElement("div");
  spacer.className = "curri-page-gap";
  spacer.setAttribute("aria-hidden", "true");
  spacer.style.height = distance / pageScale + "px";
  element.parentNode.insertBefore(spacer, element);
  // Margins no longer collapse across the spacer: take back what that added.
  const over = box(element).top - page.next;
  if (over > EPSILON) spacer.style.height = Math.max(0, distance - over) / pageScale + "px";
}

// The bottom of the last unit of the flow.
function contentBottom(element) {
  let bottom = 0;
  for (const child of flowChildren(element)) {
    bottom = Math.max(bottom, flowChildren(child).length === 0 ? box(child).bottom : contentBottom(child));
  }
  return bottom;
}

function drawSheets(pageElement, pages, geometry) {
  const sheet = geometry.sheet / geometry.scale;
  const gap = geometry.gap / geometry.scale;
  const add = (className, top, height, text) => {
    const element = document.createElement("div");
    element.className = className;
    element.setAttribute("aria-hidden", "true");
    element.style.top = top + "px";
    if (height !== undefined) element.style.height = height + "px";
    if (text) element.textContent = text;
    pageElement.appendChild(element);
  };
  for (let index = 0; index < pages; index++) {
    const top = index * (sheet + gap);
    if (gap > 0) {
      add("curri-sheet", top, sheet);
      add("curri-page-label", top, undefined, "Page " + (index + 1));
      if (index > 0) add("curri-page-band", top - gap, gap);
    } else if (index > 0) {
      add("curri-page-rule", top);
    }
  }
  const total = pages * sheet + (pages - 1) * gap;
  pageElement.style.minHeight = total + "px";
  return total;
}

// The zoom that fits the sheet and its side padding to the frame's width.
// The parent cannot read this frame's scroll position or listen to its scroll
// events (the frame has an opaque origin), so the page says how far it moved,
// and the parent's line toolbar follows its line.
let lastScroll = { x: 0, y: 0 };
function sendPageScroll() {
  const dx = window.scrollX - lastScroll.x;
  const dy = window.scrollY - lastScroll.y;
  lastScroll = { x: window.scrollX, y: window.scrollY };
  sendMessage("PAGE_SCROLL", { dx: dx, dy: dy });
}

function sendFitZoom() {
  const width = document.documentElement.clientWidth;
  if (!width) return;
  const fit = Math.floor((width / (SHEET_WIDTH_PX + 2 * PAGE_SIDE_PX)) * 100) / 100;
  const zoom = Math.min(FIT_MAX, Math.max(FIT_MIN, fit));
  if (zoom === lastFitZoom) return;
  lastFitZoom = zoom;
  sendMessage("FIT_ZOOM", { zoom: zoom });
}

// Scroll to a page's sheet.
function scrollToPage(pageNumber) {
  const pageElement = document.querySelector(".a4-page");
  if (!pageNumber || pageNumber < 1 || !pageElement) return;
  const geometry = pageGeometry(pageElement);
  const sheetTop = pageElement.getBoundingClientRect().top + window.scrollY + (pageNumber - 1) * (geometry.sheet + geometry.gap);
  // The first page goes to the very top, where the sheet already is on opening: the label above it stays in view and the opening does not scroll.
  window.scrollTo({ top: pageNumber === 1 ? 0 : Math.max(0, sheetTop - geometry.gap), behavior: "smooth" });
}

// Initialize when DOM is ready
document.addEventListener("DOMContentLoaded", function () {
  // Note: We can't use sendMessage here because iframeId isn't set yet
  // The parent will send INIT after receiving this READY message
  if (window.parent && window.parent !== window) {
    window.parent.postMessage(
      { type: "READY", payload: { timestamp: Date.now() } },
      "*"
    );
  }

  // Don't initialize anything else until we receive INIT message
});
