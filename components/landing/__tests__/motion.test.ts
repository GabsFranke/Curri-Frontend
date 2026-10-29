/**
 * The page's animation timeline: a wait counts only active time, checks every
 * frame while it runs, and only now and then while it is paused.
 */

import { STOP, createLoop } from "../motion";

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("createLoop", () => {
  it("resolves a wait after its time, counting only while active", async () => {
    let active = true;
    const loop = createLoop(() => active);
    const done = jest.fn();
    loop.wait(1000).then(done);

    await jest.advanceTimersByTimeAsync(500);
    active = false;
    await jest.advanceTimersByTimeAsync(5000);
    expect(done).not.toHaveBeenCalled();

    active = true;
    // About 500ms were counted before the pause; the rest counts once a check sees it running again.
    await jest.advanceTimersByTimeAsync(400);
    expect(done).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(500);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("does not ask for an animation frame every frame while paused", async () => {
    const frames = jest.spyOn(window, "requestAnimationFrame");
    const loop = createLoop(() => false);
    loop.wait(1000).catch(() => {});

    await jest.advanceTimersByTimeAsync(5000);

    // One frame to start, then a check every 250ms on a timer: not the 300 frames of 5 seconds.
    expect(frames).toHaveBeenCalledTimes(1);
    loop.stop();
  });

  it("rejects pending and later waits with STOP once stopped", async () => {
    const loop = createLoop(() => true);
    const pending = loop.wait(1000);

    loop.stop();

    await expect(pending).rejects.toBe(STOP);
    await expect(loop.wait(10)).rejects.toBe(STOP);
  });
});
