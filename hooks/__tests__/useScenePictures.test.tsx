import { act, renderHook } from "@testing-library/react";
import { useScenePictures } from "../useScenePictures";
import type { ComposedTemplate, StyleVariables } from "@/types/style.types";

const mockDraw = jest.fn();
const mockDispose = jest.fn();
let drawerCount = 0;
jest.mock("@/lib/scenes/sceneHost", () => ({
  ...jest.requireActual("@/lib/scenes/sceneHost"),
  createSceneDrawer: () => {
    drawerCount += 1;
    return { draw: (...args: unknown[]) => mockDraw(...args), dispose: () => mockDispose() };
  },
}));

const PICTURES = (name: string) => ({ cover: { as: "img", url: `data:image/png;base64,${name}` } });
const styles = (primary: string) => ({ primary }) as unknown as StyleVariables;

const composed = (extra: Partial<ComposedTemplate> = {}): ComposedTemplate => ({
  html: "<p></p>",
  css: "",
  variables: {} as StyleVariables,
  metadata: { emptySections: [], undefinedVariables: [] },
  has_scenes: true,
  scene_js: "export default {}",
  scene_scale: 0.64,
  scene_runtime_version: "v1",
  ...extra,
});

type Props = { id: string | null; template: ComposedTemplate | null; styles: StyleVariables };
const setup = (props: Props) => renderHook((current: Props) => useScenePictures(current.id, current.template, current.styles), { initialProps: props });

const flush = () => act(async () => {});

beforeEach(() => {
  drawerCount = 0;
  mockDraw.mockImplementation(async (_js: string, current: { primary: string }) => PICTURES(current.primary));
});

describe("useScenePictures", () => {
  it.each([
    ["no composed template yet", null],
    ["a template without 3D", composed({ has_scenes: false })],
    ["a backend that sends no scene source", composed({ scene_js: undefined })],
    ["a backend that sends no scale", composed({ scene_scale: undefined })],
    ["a backend that sends no runtime version", composed({ scene_runtime_version: undefined })],
  ])("leaves the drawing to the server for %s", async (_name, template) => {
    const { result } = setup({ id: "t1", template, styles: styles("AAAA") });
    await flush();

    expect(result.current).toEqual({ browserScenes: false, pictures: null });
    expect(mockDraw).not.toHaveBeenCalled();
  });

  it("draws with the scene, the styles, the scale and the runtime version, and returns the pictures", async () => {
    const { result } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });
    expect(result.current).toEqual({ browserScenes: true, pictures: null });
    await flush();

    expect(mockDraw).toHaveBeenCalledWith("export default {}", styles("AAAA"), 0.64, "v1");
    expect(result.current).toEqual({ browserScenes: true, pictures: PICTURES("AAAA") });
  });

  it("draws again on every style change at once, and not for the same styles in a new object", async () => {
    const { result, rerender } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });
    await flush();

    rerender({ id: "t1", template: composed(), styles: styles("AAAA") });
    await flush();
    expect(mockDraw).toHaveBeenCalledTimes(1);

    for (const color of ["BBBB", "CCCC"]) {
      rerender({ id: "t1", template: composed(), styles: styles(color) });
      await flush();
      expect(result.current.pictures).toEqual(PICTURES(color));
    }
    expect(mockDraw).toHaveBeenCalledTimes(3);
  });

  it("keeps the earlier pictures while a newer draw is on its way", async () => {
    const { result, rerender } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });
    await flush();
    let finish: (pictures: unknown) => void = () => {};
    mockDraw.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));

    rerender({ id: "t1", template: composed(), styles: styles("BBBB") });
    await flush();
    expect(result.current.pictures).toEqual(PICTURES("AAAA"));

    finish(PICTURES("BBBB"));
    await flush();
    expect(result.current.pictures).toEqual(PICTURES("BBBB"));
  });

  it("shows none of another template's pictures, not even one that arrives late", async () => {
    let finish: (pictures: unknown) => void = () => {};
    mockDraw.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const { result, rerender } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });

    rerender({ id: "t2", template: composed({ scene_js: "other" }), styles: styles("AAAA") });
    await flush();
    expect(result.current.pictures).toEqual(PICTURES("AAAA"));

    finish(PICTURES("LATE"));
    await flush();
    expect(result.current.pictures).toEqual(PICTURES("AAAA"));
    expect(mockDraw).toHaveBeenLastCalledWith("other", styles("AAAA"), 0.64, "v1");
  });

  it("gives up for the template after a failed draw, says why, and tries again for the next template", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockDraw.mockRejectedValueOnce(new Error("no WebGL2"));
    const { result, rerender } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });
    await flush();

    expect(result.current).toEqual({ browserScenes: false, pictures: null });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("server will"), expect.objectContaining({ message: "no WebGL2" }));

    // No more draws for it, whatever the styles do
    rerender({ id: "t1", template: composed(), styles: styles("BBBB") });
    await flush();
    expect(mockDraw).toHaveBeenCalledTimes(1);

    rerender({ id: "t2", template: composed({ scene_js: "other" }), styles: styles("BBBB") });
    await flush();
    expect(result.current).toEqual({ browserScenes: true, pictures: PICTURES("BBBB") });
    warn.mockRestore();
  });

  it("drops the pictures it drew once a later draw fails, so the server's own are the only ones", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result, rerender } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });
    await flush();
    expect(result.current.pictures).toEqual(PICTURES("AAAA"));

    mockDraw.mockRejectedValueOnce(new Error("The scene took too long to draw"));
    rerender({ id: "t1", template: composed(), styles: styles("BBBB") });
    await flush();

    expect(result.current).toEqual({ browserScenes: false, pictures: null });
    warn.mockRestore();
  });

  it("does not count a replaced draw as a failure", async () => {
    const { SceneSupersededError } = jest.requireActual("@/lib/scenes/sceneHost");
    mockDraw.mockRejectedValueOnce(new SceneSupersededError());
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });
    await flush();

    expect(result.current.browserScenes).toBe(true);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("has one drawer for its life, and disposes it on unmount", async () => {
    const { rerender, unmount } = setup({ id: "t1", template: composed(), styles: styles("AAAA") });
    rerender({ id: "t1", template: composed(), styles: styles("BBBB") });
    await flush();
    expect(drawerCount).toBe(1);

    unmount();
    expect(mockDispose).toHaveBeenCalledTimes(1);
  });
});
