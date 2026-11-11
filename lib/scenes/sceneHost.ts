import type { StyleVariables } from "@/types/style.types";

/** The pictures a template's scene.js draws, by scene name: how each goes into the page, and its data URL. */
export type ScenePictures = Record<string, { as: "img" | "background"; url: string }>;

/** Longest a request may take: the server's limit for a scene a user wrote. */
const DRAW_TIMEOUT_MS = 20000;

/** The picture formats the page accepts: the backend's `DATA_IMAGE`, and the controller's own check. */
const DATA_IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

/** A newer `draw` of the same drawer replaced this one, or the drawer was disposed. Callers ignore it. */
export class SceneSupersededError extends Error {
  constructor() {
    super("A newer scene draw replaced this one");
    this.name = "SceneSupersededError";
  }
}

export const isSceneSuperseded = (error: unknown): error is SceneSupersededError =>
  error instanceof Error && error.name === "SceneSupersededError";

export interface SceneDrawer {
  draw(
    sceneJs: string,
    variables: StyleVariables,
    scale: number,
    runtimeVersion: string
  ): Promise<ScenePictures>;
  /** Ends the drawer: its waiting and running draws reject as superseded. */
  dispose(): void;
}

interface DrawerState {
  disposed: boolean;
  /** The request in the queue, not sent yet. */
  waiting: DrawRequest | null;
}

interface DrawRequest {
  drawer: DrawerState;
  sceneJs: string;
  variables: StyleVariables;
  scale: number;
  version: string;
  settled: boolean;
  resolve: (pictures: ScenePictures) => void;
  reject: (error: Error) => void;
}

interface Frame {
  element: HTMLIFrameElement;
  version: string;
  runtimeBase: string;
  /** The frame's script is listening. */
  ready: Promise<void>;
  onMessage: (event: MessageEvent) => void;
}

// One frame and its Worker for the whole page, shared by every drawer. The Worker gets one request
// at a time: the rest wait here, in the order they came.
let frame: Frame | null = null;
let running: { id: number; request: DrawRequest; timer: ReturnType<typeof setTimeout> } | null = null;
const queue: DrawRequest[] = [];
let nextId = 1;

const settle = (request: DrawRequest, outcome: ScenePictures | Error) => {
  if (request.settled) return;
  request.settled = true;
  if (outcome instanceof Error) request.reject(outcome);
  else request.resolve(outcome);
};

/** The runtime files of a version, as an absolute URL ending in a slash (the frame's CSP allows that path). */
const runtimeBaseOf = (version: string): string => {
  const api = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  return new URL(`${api}/api/v1/public/scene-runtime/${encodeURIComponent(version)}/`, window.location.origin).href;
};

const removeFrame = () => {
  if (!frame) return;
  window.removeEventListener("message", frame.onMessage);
  frame.element.remove();
  frame = null;
};

/** What the Worker answered, checked before the page gets it: only picture URLs the page accepts. */
const checkedPictures = (answer: Record<string, unknown>): ScenePictures => {
  if (answer.ok !== true) {
    throw new Error(typeof answer.error === "string" && answer.error ? answer.error : "The scene could not be drawn");
  }
  const { pictures } = answer;
  if (!pictures || typeof pictures !== "object") throw new Error("The scene answered no pictures");
  return Object.fromEntries(
    Object.entries(pictures).map(([name, picture]) => {
      const { as, url } = (picture ?? {}) as { as?: unknown; url?: unknown };
      if ((as !== "img" && as !== "background") || typeof url !== "string" || !DATA_IMAGE.test(url)) {
        throw new Error(`The scene drew a picture the page cannot use: ${name}`);
      }
      return [name, { as, url }];
    })
  );
};

const ensureFrame = (version: string): Frame => {
  if (frame && frame.version !== version) removeFrame();
  if (frame) return frame;

  const origin = window.location.origin;
  const runtimeBase = runtimeBaseOf(version);
  // As the preview frame's: the opaque origin matches no 'self', so the scripts are named by URL. The
  // Worker runs from a blob. Nothing can connect, so the scene can send nothing out.
  const csp = [
    "default-src 'none'",
    `script-src ${origin}/scene-host.js blob: ${runtimeBase}`,
    "worker-src blob:",
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  const element = document.createElement("iframe");
  element.setAttribute("sandbox", "allow-scripts");
  element.setAttribute("aria-hidden", "true");
  element.tabIndex = -1;
  element.title = "Scene host";
  element.style.display = "none";
  element.srcdoc = `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="${csp}"><script src="${origin}/scene-host.js"></script></head><body></body></html>`;

  let markReady: () => void = () => {};
  const ready = new Promise<void>((resolve) => {
    markReady = resolve;
  });
  const onMessage = (event: MessageEvent) => {
    // The frame's origin is opaque, so the source is what identifies it.
    if (event.source !== element.contentWindow) return;
    const data = event.data as Record<string, unknown> | null;
    if (!data || typeof data !== "object") return;
    if (data.ready === true) {
      markReady();
    } else if (running && data.id === running.id) {
      const { request, timer } = running;
      clearTimeout(timer);
      running = null;
      try {
        settle(request, checkedPictures(data));
      } catch (error) {
        settle(request, error instanceof Error ? error : new Error(String(error)));
      }
      pump();
    }
  };
  window.addEventListener("message", onMessage);
  document.body.appendChild(element);
  frame = { element, version, runtimeBase, ready, onMessage };
  return frame;
};

const pump = () => {
  if (running) return;
  const request = queue.shift();
  if (!request) return;
  if (request.drawer.waiting === request) request.drawer.waiting = null;

  const id = nextId++;
  // Not answered in time: the frame goes, and the Worker with it. The next request makes a new one.
  const timer = setTimeout(() => {
    running = null;
    removeFrame();
    settle(request, new Error("The scene took too long to draw"));
    pump();
  }, DRAW_TIMEOUT_MS);
  running = { id, request, timer };

  const current = ensureFrame(request.version);
  void current.ready.then(() => {
    if (running?.id !== id || frame !== current) return;
    current.element.contentWindow?.postMessage(
      {
        id,
        sceneJs: request.sceneJs,
        variables: request.variables,
        scale: request.scale,
        runtimeBase: current.runtimeBase,
      },
      "*"
    );
  });
};

/**
 * Draws a template's scene.js into pictures, in a hidden sandboxed frame with a Worker, so the page
 * never stalls and the scene can reach nothing. A drawer keeps only its newest request: while its
 * draw runs, a newer `draw` replaces the one waiting, and the replaced promise rejects with
 * `SceneSupersededError`. Any other rejection means the browser cannot draw this scene.
 */
export const createSceneDrawer = (): SceneDrawer => {
  const state: DrawerState = { disposed: false, waiting: null };

  return {
    draw(sceneJs, variables, scale, runtimeVersion) {
      if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") {
        return Promise.reject(new Error("This browser cannot draw scenes"));
      }
      if (state.disposed) return Promise.reject(new SceneSupersededError());
      return new Promise<ScenePictures>((resolve, reject) => {
        const request: DrawRequest = {
          drawer: state,
          sceneJs,
          variables,
          scale,
          version: runtimeVersion,
          settled: false,
          resolve,
          reject,
        };
        if (state.waiting) {
          queue[queue.indexOf(state.waiting)] = request;
          settle(state.waiting, new SceneSupersededError());
        } else {
          queue.push(request);
        }
        state.waiting = request;
        pump();
      });
    },

    dispose() {
      state.disposed = true;
      if (state.waiting) {
        queue.splice(queue.indexOf(state.waiting), 1);
        settle(state.waiting, new SceneSupersededError());
        state.waiting = null;
      }
      // A draw already sent runs on in the Worker; its answer is dropped.
      if (running && running.request.drawer === state) settle(running.request, new SceneSupersededError());
    },
  };
};
