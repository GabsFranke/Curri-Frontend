import { isRunning, liveStateOf, sessionActivity } from "../sessionStatus";

describe("sessionStatus", () => {
  it("counts a stream waiting for the network or reconnecting as running", () => {
    expect(["connecting", "streaming", "reconnecting", "disconnected"].every((state) => isRunning(state as never))).toBe(true);
    expect(["idle", "closed", "error", "interrupted"].some((state) => isRunning(state as never))).toBe(false);
  });

  it("reads a failed stream as failed, not live", () => {
    expect(liveStateOf("error", true)).toBe("failed");
    expect(liveStateOf("streaming", true)).toBe("live");
    expect(liveStateOf("reconnecting", true)).toBe("reconnecting");
    expect(liveStateOf("disconnected", true)).toBe("offline");
    expect(liveStateOf("error", false)).toBe("offline");
    expect(sessionActivity("error")).toBe("failed");
  });
});
