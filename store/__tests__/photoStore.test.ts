import { PHOTO_CHANNEL, createPhotoStore } from "../photoStore";

/** A BroadcastChannel as the browser has it: a message reaches the other channels of the name, never the sender. */
class FakeChannel {
  static all: FakeChannel[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  posted: unknown[] = [];
  constructor(readonly name: string) {
    FakeChannel.all.push(this);
  }
  postMessage(data: unknown) {
    this.posted.push(data);
    FakeChannel.all.filter((other) => other !== this && other.name === this.name).forEach((other) => other.onmessage?.({ data }));
  }
}

const globals = globalThis as { BroadcastChannel?: unknown };

describe("photoStore", () => {
  afterEach(() => {
    delete globals.BroadcastChannel;
    FakeChannel.all = [];
  });

  it("moves the revision and sets the change flag without a BroadcastChannel (jsdom, SSR)", () => {
    const store = createPhotoStore();

    store.getState().bumpPhotoRevision();
    store.getState().setPhotoChanging(true);

    expect(store.getState().photoRevision).toBe(1);
    expect(store.getState().photoChanging).toBe(true);
  });

  it("tells the other tabs about a change, and a message moves their revision without echoing", () => {
    globals.BroadcastChannel = FakeChannel;
    const here = createPhotoStore();
    const there = createPhotoStore();

    here.getState().bumpPhotoRevision();

    expect(FakeChannel.all.map((channel) => channel.name)).toEqual([PHOTO_CHANNEL, PHOTO_CHANNEL]);
    expect(here.getState().photoRevision).toBe(1);
    expect(there.getState().photoRevision).toBe(1);
    // The receiving tab did not post back: one message in all.
    expect(FakeChannel.all.flatMap((channel) => channel.posted)).toHaveLength(1);
    expect(FakeChannel.all[1].posted).toHaveLength(0);
  });
});
