import React from "react";
import { act, renderHook } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import { usePhotoActions } from "../usePhotoActions";
import { ApiError } from "@/lib/api/client";
import {
  deleteCvPhoto,
  deleteUserPhoto,
  setCvPhotoFocus,
  setPhotoFocus,
  uploadCvPhoto,
  uploadUserPhoto,
} from "@/lib/api/users";
import { usePhotoStore } from "@/store/photoStore";

jest.mock("@/lib/api/users", () => ({
  USER_PHOTO_KEY: "/api/v1/users/me/photo",
  cvPhotoKey: (cvId: string) => `/api/v1/cvs/${cvId}/photo`,
  uploadUserPhoto: jest.fn(),
  deleteUserPhoto: jest.fn(),
  getUserPhoto: jest.fn(),
  setPhotoFocus: jest.fn(),
  uploadCvPhoto: jest.fn(),
  deleteCvPhoto: jest.fn(),
  setCvPhotoFocus: jest.fn(),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);
const jpeg = () => new File(["x"], "me.jpg", { type: "image/jpeg" });

beforeEach(() => {
  jest.clearAllMocks();
  usePhotoStore.setState({ photoRevision: 0, photoChanging: false });
});

describe("usePhotoActions routes", () => {
  const focus = { x: 0.4, y: 0.3, zoom: 2 };

  it("uses the profile routes without a cvId", async () => {
    const { result } = renderHook(() => usePhotoActions(), { wrapper });
    const file = jpeg();

    await act(async () => {
      await result.current.upload(file);
      await result.current.frame(focus);
      await result.current.remove();
      await result.current.remove(true);
    });

    expect(uploadUserPhoto).toHaveBeenCalledWith(file);
    expect(setPhotoFocus).toHaveBeenCalledWith(focus);
    expect(deleteUserPhoto).toHaveBeenNthCalledWith(1, false);
    expect(deleteUserPhoto).toHaveBeenNthCalledWith(2, true);
    expect(uploadCvPhoto).not.toHaveBeenCalled();
    expect(setCvPhotoFocus).not.toHaveBeenCalled();
    expect(deleteCvPhoto).not.toHaveBeenCalled();
  });

  it("uses the CV's routes with a cvId", async () => {
    const { result } = renderHook(() => usePhotoActions("cv-1"), { wrapper });
    const file = jpeg();

    await act(async () => {
      await result.current.upload(file);
      await result.current.frame(focus);
      await result.current.remove();
    });

    expect(uploadCvPhoto).toHaveBeenCalledWith("cv-1", file);
    expect(setCvPhotoFocus).toHaveBeenCalledWith("cv-1", focus);
    expect(deleteCvPhoto).toHaveBeenCalledWith("cv-1");
    expect(uploadUserPhoto).not.toHaveBeenCalled();
    expect(setPhotoFocus).not.toHaveBeenCalled();
    expect(deleteUserPhoto).not.toHaveBeenCalled();
  });

  it("reads the CV's photo and the profile photo again after a CV change, and moves the revision on", async () => {
    const cvFetcher = jest.fn().mockResolvedValue(null);
    const userFetcher = jest.fn().mockResolvedValue(null);
    const { result } = renderHook(
      () => {
        useSWR("/api/v1/cvs/cv-1/photo", cvFetcher);
        useSWR("/api/v1/users/me/photo", userFetcher);
        return usePhotoActions("cv-1");
      },
      { wrapper }
    );
    await act(async () => undefined);
    cvFetcher.mockClear();
    userFetcher.mockClear();

    await act(async () => {
      await result.current.upload(jpeg());
    });

    expect(cvFetcher).toHaveBeenCalled();
    expect(userFetcher).toHaveBeenCalled();
    expect(usePhotoStore.getState().photoRevision).toBe(1);
  });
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

  it("shows the busy message as the error, and takes it away when the other change is done", async () => {
    (uploadUserPhoto as jest.Mock).mockReturnValue(new Promise(() => undefined));
    const first = renderHook(() => usePhotoActions(), { wrapper });
    const second = renderHook(() => usePhotoActions(), { wrapper });
    act(() => {
      void first.result.current.upload(jpeg());
    });

    await act(async () => {
      await second.result.current.upload(jpeg());
    });
    expect(second.result.current.error).toBe("Another photo change is still on its way.");

    act(() => usePhotoStore.getState().setPhotoChanging(false));
    expect(second.result.current.error).toBeNull();
  });

  it("keeps another error when the other change is done", async () => {
    (uploadUserPhoto as jest.Mock).mockRejectedValue(new ApiError("The photo must be a JPEG, PNG or WebP image", 400, { message: { statusCode: 400, message: "The photo must be a JPEG, PNG or WebP image", error: "Bad Request" } }));
    const { result } = renderHook(() => usePhotoActions(), { wrapper });

    await act(async () => {
      await result.current.upload(jpeg());
    });
    act(() => usePhotoStore.getState().setPhotoChanging(true));
    act(() => usePhotoStore.getState().setPhotoChanging(false));

    expect(result.current.error).toBe("The photo must be a JPEG, PNG or WebP image");
  });

  it("clears the flag when the server refuses the photo", async () => {
    (uploadUserPhoto as jest.Mock).mockRejectedValue(new ApiError("The photo must be a JPEG, PNG or WebP image", 400, { message: { statusCode: 400, message: "The photo must be a JPEG, PNG or WebP image", error: "Bad Request" } }));
    const { result } = renderHook(() => usePhotoActions(), { wrapper });

    await act(async () => {
      await result.current.upload(jpeg());
    });

    expect(usePhotoStore.getState().photoChanging).toBe(false);
    expect(result.current.busy).toBe(false);
    expect(result.current.error).toBe("The photo must be a JPEG, PNG or WebP image");
    expect(usePhotoStore.getState().photoRevision).toBe(0);
  });
  describe("frame", () => {
    const focus = { x: 0.4, y: 0.3, zoom: 2 };

    it("sends the framing and moves the revision on", async () => {
      (setPhotoFocus as jest.Mock).mockResolvedValue({ focus });
      const { result } = renderHook(() => usePhotoActions(), { wrapper });

      let outcome: string | null = "pending";
      await act(async () => {
        outcome = await result.current.frame(focus);
      });

      expect(outcome).toBeNull();
      expect(setPhotoFocus).toHaveBeenCalledWith(focus);
      expect(usePhotoStore.getState().photoRevision).toBe(1);
      expect(usePhotoStore.getState().photoChanging).toBe(false);
    });

    it("says why when the server refuses, and keeps the revision", async () => {
      (setPhotoFocus as jest.Mock).mockRejectedValue(new ApiError("Add a photo first", 400, { message: { statusCode: 400, message: "Add a photo first", error: "Bad Request" } }));
      const { result } = renderHook(() => usePhotoActions(), { wrapper });

      let outcome: string | null = null;
      await act(async () => {
        outcome = await result.current.frame(focus);
      });

      expect(outcome).toBe("Add a photo first");
      expect(result.current.error).toBe("Add a photo first");
      expect(usePhotoStore.getState().photoRevision).toBe(0);
    });

    it("keeps the too many text for a 429", async () => {
      (setPhotoFocus as jest.Mock).mockRejectedValue(new ApiError("Too Many Requests", 429, {}));
      const { result } = renderHook(() => usePhotoActions(), { wrapper });

      let outcome: string | null = null;
      await act(async () => {
        outcome = await result.current.frame(focus);
      });

      expect(outcome).toBe("Too many uploads. Try again in a minute.");
    });

    it("sends a framing made meanwhile once the first is done, and drops the ones between", async () => {
      let finish: (value: unknown) => void = () => undefined;
      (setPhotoFocus as jest.Mock)
        .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
        .mockResolvedValue({ focus });
      const { result } = renderHook(() => usePhotoActions(), { wrapper });

      let outcome: Promise<string | null> = Promise.resolve(null);
      act(() => {
        outcome = result.current.frame({ x: 0.5, y: 0.5, zoom: 1 });
      });
      await act(async () => {
        await result.current.frame({ x: 0.6, y: 0.5, zoom: 1 });
        await result.current.frame(focus);
      });
      expect(setPhotoFocus).toHaveBeenCalledTimes(1);

      await act(async () => {
        finish({});
        await outcome;
      });

      expect(setPhotoFocus).toHaveBeenCalledTimes(2);
      expect(setPhotoFocus).toHaveBeenLastCalledWith(focus);
    });
  });
});
