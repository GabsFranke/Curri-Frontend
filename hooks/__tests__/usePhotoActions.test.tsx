import React from "react";
import { act, renderHook } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import { usePhotoActions } from "../usePhotoActions";
import { ApiError } from "@/lib/api/client";
import { deleteUserPhoto, uploadUserPhoto } from "@/lib/api/users";
import { usePhotoStore } from "@/store/photoStore";

jest.mock("@/lib/api/users", () => ({
  USER_PHOTO_KEY: "/api/v1/users/me/photo",
  uploadUserPhoto: jest.fn(),
  deleteUserPhoto: jest.fn(),
  getUserPhoto: jest.fn(),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);
const jpeg = () => new File(["x"], "me.jpg", { type: "image/jpeg" });

beforeEach(() => {
  jest.clearAllMocks();
  usePhotoStore.setState({ photoRevision: 0, photoChanging: false });
});

describe("usePhotoActions", () => {
  it("raises the shared flag for the request and clears it when the change is done", async () => {
    let finish: (value: unknown) => void = () => undefined;
    (uploadUserPhoto as jest.Mock).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderHook(() => usePhotoActions(), { wrapper });

    let outcome: Promise<string | null> = Promise.resolve(null);
    act(() => {
      outcome = result.current.upload(jpeg());
    });

    expect(usePhotoStore.getState().photoChanging).toBe(true);
    expect(result.current.busy).toBe(true);

    await act(async () => {
      finish({ photo_storage_key: "k" });
      await outcome;
    });

    expect(await outcome).toBeNull();
    expect(usePhotoStore.getState().photoChanging).toBe(false);
    expect(result.current.busy).toBe(false);
    expect(usePhotoStore.getState().photoRevision).toBe(1);
  });

  it("stays busy until the photo is read again, not only until the request ends", async () => {
    (deleteUserPhoto as jest.Mock).mockResolvedValue(undefined);
    let reread: () => void = () => undefined;
    let reads = 0;
    // The first read (on mount) answers at once; the one after the change waits for the test.
    const fetcher = jest.fn(() => (reads++ === 0 ? Promise.resolve(null) : new Promise<null>((resolve) => (reread = () => resolve(null)))));
    const { result } = renderHook(
      () => {
        useSWR("/api/v1/users/me/photo", fetcher);
        return usePhotoActions();
      },
      { wrapper }
    );
    await act(async () => undefined);

    let outcome: Promise<string | null> = Promise.resolve("pending");
    let settled = false;
    await act(async () => {
      outcome = result.current.remove().then((value) => {
        settled = true;
        return value;
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // The request is done and the revision moved, but the photo is still being read.
    expect(usePhotoStore.getState().photoRevision).toBe(1);
    expect(settled).toBe(false);
    expect(result.current.busy).toBe(true);
    expect(usePhotoStore.getState().photoChanging).toBe(true);

    await act(async () => {
      reread();
      await outcome;
    });

    expect(await outcome).toBeNull();
    expect(result.current.busy).toBe(false);
    expect(usePhotoStore.getState().photoChanging).toBe(false);
  });

  it("refuses a second change while one is on its way, with the busy message", async () => {
    (uploadUserPhoto as jest.Mock).mockReturnValue(new Promise(() => undefined));
    const first = renderHook(() => usePhotoActions(), { wrapper });
    const second = renderHook(() => usePhotoActions(), { wrapper });
    act(() => {
      void first.result.current.upload(jpeg());
    });

    let refused: string | null = null;
    await act(async () => {
      refused = await second.result.current.remove();
    });

    expect(refused).toBe("Another photo change is still on its way.");
    expect(deleteUserPhoto).not.toHaveBeenCalled();
    expect(usePhotoStore.getState().photoChanging).toBe(true);
  });

  it("clears the flag when the server refuses the photo", async () => {
    (uploadUserPhoto as jest.Mock).mockRejectedValue(new ApiError("The photo must be a JPEG, PNG or WebP image", 400, { message: "The photo must be a JPEG, PNG or WebP image" }));
    const { result } = renderHook(() => usePhotoActions(), { wrapper });

    await act(async () => {
      await result.current.upload(jpeg());
    });

    expect(usePhotoStore.getState().photoChanging).toBe(false);
    expect(result.current.busy).toBe(false);
    expect(result.current.error).toBe("The photo must be a JPEG, PNG or WebP image");
    expect(usePhotoStore.getState().photoRevision).toBe(0);
  });
});
