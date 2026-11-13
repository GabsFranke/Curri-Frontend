/**
 * Access token cache and 401 retry of the authenticated axios instance.
 */

import {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { updateCvMetadata } from "../cv";
import {
  ApiError,
  axiosInstance,
  clearTokenCache,
  getAuthToken,
  publicAxiosInstance,
} from "../client";

jest.mock("@auth0/nextjs-auth0", () => ({ getAccessToken: jest.fn() }));
jest.mock("../../logger");

const mockGetAccessToken = getAccessToken as jest.MockedFunction<
  typeof getAccessToken
>;

const T0 = Date.UTC(2026, 9, 16, 12, 0, 0);
const MINUTE = 60 * 1000;

function base64url(value: string): string {
  return btoa(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** An unsigned JWT; the sub makes the payload use base64url-only characters. */
function jwt(expMs: number, name: string): string {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({ exp: Math.floor(expMs / 1000), sub: "auth0|??>>~~", name })
  );
  return `${header}.${payload}.sig`;
}

function expOf(token: string | undefined): number {
  try {
    const payload = token!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).exp * 1000;
  } catch {
    return 0;
  }
}

/** A fake backend that answers 200 when it accepts the bearer token, else 401. */
function backend(accepts: (token: string | undefined) => boolean) {
  return jest.fn(
    async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
      const header = config.headers.Authorization;
      const token =
        typeof header === "string" ? header.replace(/^Bearer /, "") : undefined;
      const ok = accepts(token);
      const response = {
        data: ok ? { token } : { message: "Unauthorized" },
        status: ok ? 200 : 401,
        statusText: ok ? "OK" : "Unauthorized",
        headers: {},
        config,
      } as AxiosResponse;
      if (!ok) {
        throw new AxiosError(
          "Request failed with status code 401",
          AxiosError.ERR_BAD_REQUEST,
          config,
          {},
          response
        );
      }
      return response;
    }
  );
}

const originalAdapter = axiosInstance.defaults.adapter;
const originalPublicAdapter = publicAxiosInstance.defaults.adapter;

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  mockGetAccessToken.mockReset();
  clearTokenCache();
});

afterEach(() => {
  axiosInstance.defaults.adapter = originalAdapter;
  publicAxiosInstance.defaults.adapter = originalPublicAdapter;
  jest.useRealTimers();
});

describe("access token cache", () => {
  it("refetches a token whose exp is 5 minutes away after 4 minutes", async () => {
    const first = jwt(T0 + 5 * MINUTE, "first");
    const second = jwt(T0 + 65 * MINUTE, "second");
    mockGetAccessToken
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);

    await expect(getAuthToken()).resolves.toBe(first);

    jest.setSystemTime(T0 + 4 * MINUTE - 1000);
    await expect(getAuthToken()).resolves.toBe(first);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(1);

    jest.setSystemTime(T0 + 4 * MINUTE + 1000);
    await expect(getAuthToken()).resolves.toBe(second);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });

  it("refetches a token whose exp is 24 h away after 10 minutes", async () => {
    const first = jwt(T0 + 24 * 60 * MINUTE, "first");
    const second = jwt(T0 + 24 * 60 * MINUTE, "second");
    mockGetAccessToken
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);

    await expect(getAuthToken()).resolves.toBe(first);

    jest.setSystemTime(T0 + 10 * MINUTE - 1000);
    await expect(getAuthToken()).resolves.toBe(first);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(1);

    jest.setSystemTime(T0 + 10 * MINUTE + 1000);
    await expect(getAuthToken()).resolves.toBe(second);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["an opaque token", "opaque-token"],
    ["a token with an unreadable payload", "aaa.%%%.ccc"],
    ["a JWT without exp", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.sig"],
  ])("caches %s for at most 60 s", async (_label, token) => {
    mockGetAccessToken
      .mockResolvedValueOnce(token)
      .mockResolvedValueOnce("fresh-token");

    await expect(getAuthToken()).resolves.toBe(token);

    jest.setSystemTime(T0 + 30 * 1000);
    await expect(getAuthToken()).resolves.toBe(token);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(1);

    jest.setSystemTime(T0 + 60 * 1000);
    await expect(getAuthToken()).resolves.toBe("fresh-token");
    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });
});

describe("axiosInstance 401 retry", () => {
  it("resolves when the retry after a 401 succeeds", async () => {
    mockGetAccessToken
      .mockResolvedValueOnce("stale-token")
      .mockResolvedValueOnce("fresh-token");
    const adapter = backend((token) => token === "fresh-token");
    axiosInstance.defaults.adapter = adapter;

    const response = await axiosInstance.get("/api/v1/dashboard/jobs/feed");

    expect(response.status).toBe(200);
    expect(response.data).toEqual({ token: "fresh-token" });
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });

  it("rejects on a second 401 and calls getAccessToken a bounded number of times", async () => {
    let n = 0;
    mockGetAccessToken.mockImplementation(async () => `token-${++n}`);
    const adapter = backend(() => false);
    axiosInstance.defaults.adapter = adapter;

    const result = axiosInstance.get("/api/v1/dashboard/jobs/feed");

    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ statusCode: 401 });
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 401 on a request sent without a token", async () => {
    mockGetAccessToken.mockRejectedValue(new Error("no session"));
    const adapter = backend(() => false);
    axiosInstance.defaults.adapter = adapter;

    await expect(axiosInstance.get("/x")).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("shares one refresh between three concurrent requests after expiry", async () => {
    const expiring = jwt(T0 + 5 * MINUTE, "expiring");
    const renewed = jwt(T0 + 70 * MINUTE, "renewed");
    mockGetAccessToken
      .mockResolvedValueOnce(expiring)
      .mockResolvedValueOnce(renewed);
    // The backend accepts a token only before its exp.
    const adapter = backend((token) => expOf(token) > Date.now());
    axiosInstance.defaults.adapter = adapter;

    await axiosInstance.get("/warm-up");
    jest.setSystemTime(T0 + 10 * MINUTE);

    const responses = await Promise.all([
      axiosInstance.get("/a"),
      axiosInstance.get("/b"),
      axiosInstance.get("/c"),
    ]);

    expect(responses.map((r) => r.data.token)).toEqual([
      renewed,
      renewed,
      renewed,
    ]);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });

  it("shares one refresh between three concurrent requests that get a 401", async () => {
    // The cache thinks the token is valid, the backend no longer accepts it.
    const rejected = jwt(T0 + 60 * MINUTE, "rejected");
    const renewed = jwt(T0 + 70 * MINUTE, "renewed");
    mockGetAccessToken
      .mockResolvedValueOnce(rejected)
      .mockResolvedValueOnce(renewed);
    const adapter = backend((token) => token === renewed);
    axiosInstance.defaults.adapter = adapter;

    const responses = await Promise.all([
      axiosInstance.get("/a"),
      axiosInstance.get("/b"),
      axiosInstance.get("/c"),
    ]);

    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(adapter).toHaveBeenCalledTimes(6);
    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });
});

describe("publicAxiosInstance", () => {
  it("sends no token and rejects a 401 without a refresh or a retry", async () => {
    const adapter = backend(() => false);
    publicAxiosInstance.defaults.adapter = adapter;

    await expect(publicAxiosInstance.get("/api/v1/jobs")).rejects.toMatchObject(
      { statusCode: 401 }
    );
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(adapter.mock.calls[0][0].headers.Authorization).toBeUndefined();
    expect(mockGetAccessToken).not.toHaveBeenCalled();
  });
});

describe("keepalive saves", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("send no User-Agent header, which the backend's CORS preflight does not allow", async () => {
    // jsdom has no Response, so axios calls fetch(url, init) and reads this minimal stand-in.
    const reply = { ok: true, status: 200, statusText: "OK", headers: {}, json: async () => ({}), text: async () => "{}" };
    const fetchMock = jest.fn(async (_url: string, _init: RequestInit) => reply);
    global.fetch = fetchMock as unknown as typeof fetch;
    mockGetAccessToken.mockResolvedValue(jwt(T0 + 60 * MINUTE, "keepalive"));

    await updateCvMetadata("cv-1", { cv_name: "CV" }, { keepalive: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1];
    expect(init.keepalive).toBe(true);
    const sent = Object.keys(init.headers as Record<string, string>).map((name) => name.toLowerCase());
    expect(sent).toContain("authorization");
    expect(sent).not.toContain("user-agent");
  });

  it("use the cached token past its cache time while it has not expired, without a refetch", async () => {
    const reply = { ok: true, status: 200, statusText: "OK", headers: {}, json: async () => ({}), text: async () => "{}" };
    const fetchMock = jest.fn(async (_url: string, _init: RequestInit) => reply);
    global.fetch = fetchMock as unknown as typeof fetch;
    const cached = jwt(T0 + 24 * 60 * MINUTE, "cached");
    mockGetAccessToken.mockResolvedValueOnce(cached).mockResolvedValue(jwt(T0 + 24 * 60 * MINUTE, "new"));
    await getAuthToken();

    // 11 minutes on: the 10 minute cache is over, the token itself is valid.
    jest.setSystemTime(T0 + 11 * MINUTE);
    await updateCvMetadata("cv-1", { cv_name: "CV" }, { keepalive: true });

    expect(mockGetAccessToken).toHaveBeenCalledTimes(1);
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization ?? headers.authorization).toBe(`Bearer ${cached}`);
  });

  it("fetch a token when the cached one has expired", async () => {
    const reply = { ok: true, status: 200, statusText: "OK", headers: {}, json: async () => ({}), text: async () => "{}" };
    global.fetch = jest.fn(async () => reply) as unknown as typeof fetch;
    mockGetAccessToken
      .mockResolvedValueOnce(jwt(T0 + 5 * MINUTE, "old"))
      .mockResolvedValue(jwt(T0 + 60 * MINUTE, "new"));
    await getAuthToken();

    jest.setSystemTime(T0 + 6 * MINUTE);
    await updateCvMetadata("cv-1", { cv_name: "CV" }, { keepalive: true });

    expect(mockGetAccessToken).toHaveBeenCalledTimes(2);
  });
});

describe("error messages", () => {
  /** An adapter that answers `status` with `data`. */
  const answering = (status: number, data: unknown) =>
    jest.fn(async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
      const response = { data, status, statusText: "", headers: {}, config } as AxiosResponse;
      throw new AxiosError(`Request failed with status code ${status}`, AxiosError.ERR_BAD_REQUEST, config, {}, response);
    });

  it.each([
    ["authenticated", axiosInstance],
    ["public", publicAxiosInstance],
  ])("reads the text of a { message, code } body on the %s instance, and keeps the body", async (_name, instance) => {
    mockGetAccessToken.mockResolvedValue(jwt(T0 + 60 * MINUTE, "t"));
    const body = {
      statusCode: 409,
      message: { message: "This template needs your photo to export.", code: "PHOTO_REQUIRED" },
    };
    instance.defaults.adapter = answering(409, body);

    const error = await instance.post("/api/v1/cvs/cv-1/finalize-pdf", {}).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe("This template needs your photo to export.");
    expect(error.errorData.message).toEqual(body.message);
  });

  it("joins the reasons of a validation error", async () => {
    mockGetAccessToken.mockResolvedValue(jwt(T0 + 60 * MINUTE, "t"));
    axiosInstance.defaults.adapter = answering(400, {
      statusCode: 400,
      message: ["name must be a string", "tags must be an array"],
    });

    const error = await axiosInstance.post("/api/v1/templates", {}).catch((caught) => caught);

    expect(error.message).toBe("name must be a string. tags must be an array");
  });

  it("still reads a plain message", async () => {
    mockGetAccessToken.mockResolvedValue(jwt(T0 + 60 * MINUTE, "t"));
    axiosInstance.defaults.adapter = answering(400, { statusCode: 400, message: "The photo must be a JPEG, PNG or WebP image" });

    const error = await axiosInstance.post("/api/v1/users/me/photo", {}).catch((caught) => caught);

    expect(error.message).toBe("The photo must be a JPEG, PNG or WebP image");
  });
});
