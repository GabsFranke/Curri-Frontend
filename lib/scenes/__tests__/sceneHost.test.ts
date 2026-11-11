/**
 * lib/scenes/sceneHost.ts with a mocked frame: the frame's script and its Worker are not run, the
 * test plays the frame's side with messages.
 */
import type { StyleVariables } from "@/types/style.types";

type Host = typeof import("../sceneHost");

const PNG = "data:image/png;base64,AAAA";
const JPEG = "data:image/jpeg;base64,BBBB==";
const VARIABLES = { colors: { primary: "#112233" } } as unknown as StyleVariables;

let host: Host;
const globals = globalThis as unknown as { OffscreenCanvas?: unknown; Worker?: unknown };

const frame = () => document.querySelector<HTMLIFrameElement>("iframe");

/** What the page posted to the frame, in order. Installed once per frame. */
const posts = new WeakMap<HTMLIFrameElement, jest.SpyInstance>();
const postedTo = (element: HTMLIFrameElement) => {
  let spy = posts.get(element);
  if (!spy) {
    spy = jest.spyOn(element.contentWindow!, "postMessage").mockImplementation(() => {});
    posts.set(element, spy);
  }
  return spy;
};
const requests = (element: HTMLIFrameElement) =>
  postedTo(element).mock.calls.map(([message]) => message as { id: number; sceneJs: string; runtimeBase: string });

/** The frame's script says something to the page. */
const fromFrame = (element: HTMLIFrameElement, data: unknown, source: Window | null = element.contentWindow) =>
  window.dispatchEvent(new MessageEvent("message", { data, source }));

const settle = () => jest.advanceTimersByTimeAsync(0);

/** The frame of the first draw, listening: the page may post to it now. */
const readyFrame = async () => {
  const element = frame()!;
  postedTo(element);
  fromFrame(element, { ready: true });
  await settle();
  return element;
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.resetModules();
  process.env.NEXT_PUBLIC_API_URL = "http://api.test/";
  globals.OffscreenCanvas = class {};
  globals.Worker = class {};
  host = await import("../sceneHost");
});

afterEach(() => {
  document.body.innerHTML = "";
  delete globals.OffscreenCanvas;
  delete globals.Worker;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("createSceneDrawer", () => {
  it("rejects at once, and makes no frame, when the browser has no OffscreenCanvas or no Worker", async () => {
    delete globals.OffscreenCanvas;
    await expect(host.createSceneDrawer().draw("js", VARIABLES, 0.64, "v1")).rejects.toThrow(/cannot draw scenes/);
    globals.OffscreenCanvas = class {};
    delete globals.Worker;
    await expect(host.createSceneDrawer().draw("js", VARIABLES, 0.64, "v1")).rejects.toThrow(/cannot draw scenes/);

    expect(frame()).toBeNull();
  });

  it("makes one hidden frame, sandboxed without allow-same-origin, whose policy names only the host script, blobs and the runtime path", async () => {
    const drawer = host.createSceneDrawer();
    void drawer.draw("js", VARIABLES, 0.64, "v1").catch(() => {});

    const element = frame()!;
    expect(element.parentElement).toBe(document.body);
    expect(element.getAttribute("sandbox")).toBe("allow-scripts");
    expect(element.style.display).toBe("none");
    const policy = /content="([^"]*)"/.exec(element.srcdoc)![1];
    expect(policy).toBe(
      [
        "default-src 'none'",
        "script-src http://localhost/scene-host.js blob: http://api.test/api/v1/public/scene-runtime/v1/",
        "worker-src blob:",
        "connect-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
      ].join("; ")
    );
    expect(element.srcdoc).toContain('<script src="http://localhost/scene-host.js"></script>');
    drawer.dispose();
  });

  it("sends the request once the frame is listening, and resolves with the pictures it answers", async () => {
    const drawer = host.createSceneDrawer();
    const drawn = drawer.draw("export default {}", VARIABLES, 0.64, "v1");
    const element = await readyFrame();

    const [request] = requests(element);
    expect(request).toEqual({
      id: expect.any(Number),
      sceneJs: "export default {}",
      variables: VARIABLES,
      scale: 0.64,
      runtimeBase: "http://api.test/api/v1/public/scene-runtime/v1/",
    });

    fromFrame(element, { id: request.id, ok: true, pictures: { cover: { as: "img", url: PNG }, strip: { as: "background", url: JPEG } } });
    await expect(drawn).resolves.toEqual({ cover: { as: "img", url: PNG }, strip: { as: "background", url: JPEG } });
  });

  it("posts nothing before the frame says it is ready", async () => {
    const drawer = host.createSceneDrawer();
    void drawer.draw("js", VARIABLES, 0.64, "v1").catch(() => {});
    const element = frame()!;
    postedTo(element);

    await jest.advanceTimersByTimeAsync(5000);

    expect(requests(element)).toHaveLength(0);
    drawer.dispose();
  });

  it("takes messages only from its own frame, and only for the request that runs", async () => {
    const drawer = host.createSceneDrawer();
    const drawn = drawer.draw("js", VARIABLES, 0.64, "v1");
    const element = await readyFrame();
    const [{ id }] = requests(element);
    let done = false;
    void drawn.then(() => (done = true), () => (done = true));

    fromFrame(element, { id, ok: true, pictures: { cover: { as: "img", url: PNG } } }, window);
    fromFrame(element, { id: id + 100, ok: true, pictures: { cover: { as: "img", url: PNG } } });
    fromFrame(element, "not an object");
    fromFrame(element, null);
    await settle();
    expect(done).toBe(false);

    fromFrame(element, { id, ok: true, pictures: {} });
    await expect(drawn).resolves.toEqual({});
  });

  it.each([
    ["a picture that is neither img nor background", { cover: { as: "video", url: PNG } }],
    ["a url that is not a data image", { cover: { as: "img", url: "https://example.com/a.png" } }],
    ["a url of another image type", { cover: { as: "img", url: "data:image/svg+xml;base64,AAAA" } }],
    ["a url that could close the css url()", { cover: { as: "background", url: 'data:image/png;base64,AA")x' } }],
    ["a picture with no url", { cover: { as: "img" } }],
    ["a picture that is not an object", { cover: "x" }],
  ])("rejects an answer with %s", async (_name, pictures) => {
    const drawer = host.createSceneDrawer();
    const drawn = drawer.draw("js", VARIABLES, 0.64, "v1");
    const element = await readyFrame();
    fromFrame(element, { id: requests(element)[0].id, ok: true, pictures });

    await expect(drawn).rejects.toThrow(/picture the page cannot use/);
  });

  it("rejects with the scene's own message when the Worker says the scene failed", async () => {
    const drawer = host.createSceneDrawer();
    const drawn = drawer.draw("js", VARIABLES, 0.64, "v1");
    const element = await readyFrame();
    fromFrame(element, { id: requests(element)[0].id, ok: false, error: "document is not defined" });

    await expect(drawn).rejects.toThrow("document is not defined");
  });

  it("keeps only the newest request of a drawer: the one waiting is replaced and its promise rejects as superseded", async () => {
    const drawer = host.createSceneDrawer();
    const first = drawer.draw("one", VARIABLES, 0.64, "v1");
    const element = await readyFrame();
    const second = drawer.draw("two", VARIABLES, 0.64, "v1");
    const third = drawer.draw("three", VARIABLES, 0.64, "v1");

    const secondError = await second.catch((error: unknown) => error);
    expect(host.isSceneSuperseded(secondError)).toBe(true);
    expect(host.isSceneSuperseded(new Error("other"))).toBe(false);

    // Only the first was sent; the third goes when the first is answered
    expect(requests(element).map((request) => request.sceneJs)).toEqual(["one"]);
    fromFrame(element, { id: requests(element)[0].id, ok: true, pictures: { a: { as: "img", url: PNG } } });
    await expect(first).resolves.toEqual({ a: { as: "img", url: PNG } });
    await settle();
    expect(requests(element).map((request) => request.sceneJs)).toEqual(["one", "three"]);
    fromFrame(element, { id: requests(element)[1].id, ok: true, pictures: { b: { as: "img", url: JPEG } } });
    await expect(third).resolves.toEqual({ b: { as: "img", url: JPEG } });
  });

  it("shares one frame between drawers, and the Worker gets one request at a time, in order", async () => {
    const a = host.createSceneDrawer();
    const b = host.createSceneDrawer();
    const drawnA = a.draw("from a", VARIABLES, 0.64, "v1");
    const drawnB = b.draw("from b", VARIABLES, 0.64, "v1");
    const element = await readyFrame();

    expect(document.querySelectorAll("iframe")).toHaveLength(1);
    expect(requests(element).map((request) => request.sceneJs)).toEqual(["from a"]);

    fromFrame(element, { id: requests(element)[0].id, ok: true, pictures: {} });
    await drawnA;
    await settle();
    expect(requests(element).map((request) => request.sceneJs)).toEqual(["from a", "from b"]);
    fromFrame(element, { id: requests(element)[1].id, ok: true, pictures: {} });
    await expect(drawnB).resolves.toEqual({});
  });

  it("a disposed drawer rejects its waiting and its running draws as superseded, and its late answer is dropped", async () => {
    const a = host.createSceneDrawer();
    const b = host.createSceneDrawer();
    const running = a.draw("running", VARIABLES, 0.64, "v1");
    const element = await readyFrame();
    const waiting = a.draw("waiting", VARIABLES, 0.64, "v1");
    const other = b.draw("other", VARIABLES, 0.64, "v1");

    a.dispose();

    expect(host.isSceneSuperseded(await running.catch((error: unknown) => error))).toBe(true);
    expect(host.isSceneSuperseded(await waiting.catch((error: unknown) => error))).toBe(true);
    expect(host.isSceneSuperseded(await a.draw("again", VARIABLES, 0.64, "v1").catch((error: unknown) => error))).toBe(true);

    // The Worker still answers the running one; the next request goes after that
    fromFrame(element, { id: requests(element)[0].id, ok: true, pictures: {} });
    await settle();
    expect(requests(element).map((request) => request.sceneJs)).toEqual(["running", "other"]);
    fromFrame(element, { id: requests(element)[1].id, ok: true, pictures: {} });
    await expect(other).resolves.toEqual({});
  });

  it("removes the frame, which ends the Worker, when a request is not answered in 20 s, and the next request makes a new one", async () => {
    const drawer = host.createSceneDrawer();
    const slow = drawer.draw("slow", VARIABLES, 0.64, "v1");
    const failure = slow.catch((error: unknown) => error);
    const first = await readyFrame();

    await jest.advanceTimersByTimeAsync(19999);
    expect(frame()).toBe(first);
    await jest.advanceTimersByTimeAsync(1);

    expect(String(await failure)).toMatch(/took too long/);
    expect(frame()).toBeNull();
    expect(document.body.contains(first)).toBe(false);

    const next = drawer.draw("next", VARIABLES, 0.64, "v1");
    const second = await readyFrame();
    expect(second).not.toBe(first);
    expect(requests(second).map((request) => request.sceneJs)).toEqual(["next"]);
    fromFrame(second, { id: requests(second)[0].id, ok: true, pictures: {} });
    await expect(next).resolves.toEqual({});
  });

  it("an answer in time cancels the timeout", async () => {
    const drawer = host.createSceneDrawer();
    const drawn = drawer.draw("js", VARIABLES, 0.64, "v1");
    const element = await readyFrame();
    fromFrame(element, { id: requests(element)[0].id, ok: true, pictures: {} });
    await drawn;

    await jest.advanceTimersByTimeAsync(60000);

    expect(frame()).toBe(element);
  });

  it("makes a new frame, with the new runtime path, when the runtime version changes", async () => {
    const drawer = host.createSceneDrawer();
    const one = drawer.draw("js", VARIABLES, 0.64, "v1");
    const first = await readyFrame();
    fromFrame(first, { id: requests(first)[0].id, ok: true, pictures: {} });
    await one;

    const two = drawer.draw("js", VARIABLES, 0.64, "v2");
    const second = await readyFrame();

    expect(second).not.toBe(first);
    expect(document.querySelectorAll("iframe")).toHaveLength(1);
    expect(second.srcdoc).toContain("http://api.test/api/v1/public/scene-runtime/v2/");
    expect(requests(second)[0].runtimeBase).toBe("http://api.test/api/v1/public/scene-runtime/v2/");
    drawer.dispose();
    await two.catch(() => {});
  });
});
