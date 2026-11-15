/**
 * Server errors with a code read in the site language: a translated message when one exists for the
 * code (params filled in), else the server's own text.
 */

import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { ApiError, axiosInstance, publicAxiosInstance } from "../client";
import { setApiErrorTranslator, translatedApiError } from "../errorMessages";

jest.mock("@auth0/nextjs-auth0", () => ({ getAccessToken: jest.fn() }));
jest.mock("../../logger");

const mockGetAccessToken = getAccessToken as jest.MockedFunction<typeof getAccessToken>;

const MESSAGES: Record<string, (params?: Record<string, unknown>) => string> = {
  TOO_MANY: (params) => `Puedes agregar hasta ${params?.limit} elementos.`,
  CV_CHANGED_ELSEWHERE: () => "Este CV cambió en otro lugar.",
};

const translate = (code: string, params?: Record<string, unknown>) => MESSAGES[code]?.(params);

/** The wrapped body the backend's exception filter sends for `new ConflictException({ message, code, params })`. */
const body = (inner: unknown) => ({ statusCode: 409, message: inner });

/** A fake backend answering every request with a 409 and `data`. */
function failWith(data: unknown) {
  return async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const response = { data, status: 409, statusText: "Conflict", headers: {}, config } as AxiosResponse;
    throw new AxiosError("Request failed with status code 409", "ERR_BAD_REQUEST", config, null, response);
  };
}

describe("translatedApiError", () => {
  afterEach(() => setApiErrorTranslator(null));

  it("translates a code, passing its params", () => {
    setApiErrorTranslator(translate);

    expect(translatedApiError(body({ message: "You can add up to 20 items.", code: "TOO_MANY", params: { limit: 20 } }))).toBe(
      "Puedes agregar hasta 20 elementos."
    );
  });

  it("has nothing for a code with no message", () => {
    setApiErrorTranslator(translate);

    expect(translatedApiError(body({ message: "Nope", code: "UNKNOWN_CODE" }))).toBeUndefined();
  });

  it("has nothing for a body with no code, a plain text or a list of reasons", () => {
    setApiErrorTranslator(translate);

    expect(translatedApiError(body({ message: "Nope" }))).toBeUndefined();
    expect(translatedApiError(body("Nope"))).toBeUndefined();
    expect(translatedApiError(body(["a", "b"]))).toBeUndefined();
    expect(translatedApiError(undefined)).toBeUndefined();
  });

  it("has nothing until a translator is set", () => {
    expect(translatedApiError(body({ message: "Nope", code: "CV_CHANGED_ELSEWHERE" }))).toBeUndefined();
  });
});

describe("ApiError messages", () => {
  const originalAdapters = [axiosInstance.defaults.adapter, publicAxiosInstance.defaults.adapter];

  beforeEach(() => {
    mockGetAccessToken.mockResolvedValue("token");
    setApiErrorTranslator(translate);
  });
  afterEach(() => {
    setApiErrorTranslator(null);
    [axiosInstance.defaults.adapter, publicAxiosInstance.defaults.adapter] = originalAdapters;
  });

  it.each([
    ["authenticated", axiosInstance],
    ["public", publicAxiosInstance],
  ])("uses the translated message on the %s instance when one exists for the code", async (_name, instance) => {
    instance.defaults.adapter = failWith(body({ message: "This CV changed elsewhere.", code: "CV_CHANGED_ELSEWHERE" }));

    const error = await instance.get("/x").catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe("Este CV cambió en otro lugar.");
    expect(error.statusCode).toBe(409);
    // The body is kept as the server sent it
    expect(error.errorData.message.message).toBe("This CV changed elsewhere.");
  });

  it("keeps the server's message for a code with no translation", async () => {
    axiosInstance.defaults.adapter = failWith(body({ message: "Something specific.", code: "UNKNOWN_CODE" }));

    const error = await axiosInstance.get("/x").catch((e) => e);

    expect(error.message).toBe("Something specific.");
  });

  it("keeps the server's message when no translator is set", async () => {
    setApiErrorTranslator(null);
    axiosInstance.defaults.adapter = failWith(body({ message: "This CV changed elsewhere.", code: "CV_CHANGED_ELSEWHERE" }));

    const error = await axiosInstance.get("/x").catch((e) => e);

    expect(error.message).toBe("This CV changed elsewhere.");
  });
});
