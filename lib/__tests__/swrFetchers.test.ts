import {
  swrFetcher,
  swrArrayFetcher,
  conditionalSwrFetcher,
  fetcherCvs,
} from "../swrFetchers";
import { axiosInstance } from "@/lib/api";
import { ApiError } from "@/lib/api";

// Mock the dependencies
jest.mock("@/lib/api", () => ({
  axiosInstance: {
    get: jest.fn(),
  },
  ApiError: jest.fn().mockImplementation((message, statusCode, errorData) => {
    const error = new Error(message);
    (
      error as unknown as {
        statusCode: number;
        errorData: unknown;
        name: string;
      }
    ).statusCode = statusCode;
    (
      error as unknown as {
        statusCode: number;
        errorData: unknown;
        name: string;
      }
    ).errorData = errorData;
    (
      error as unknown as {
        statusCode: number;
        errorData: unknown;
        name: string;
      }
    ).name = "ApiError";
    return error;
  }),
}));

jest.mock("../logger", () => ({
  debug: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const mockAxiosInstance = axiosInstance as jest.Mocked<typeof axiosInstance>;

describe("swrFetchers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("swrFetcher", () => {
    it("should successfully fetch data and return response.data", async () => {
      const mockData = { id: 1, name: "Test" };
      const mockResponse = {
        data: mockData,
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrFetcher("/api/test");

      expect(mockAxiosInstance.get).toHaveBeenCalledWith("/api/test");
      expect(result).toEqual(mockData);
    });

    it("should handle successful response with no data", async () => {
      const mockResponse = {
        data: null,
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrFetcher("/api/empty");

      expect(result).toBeNull();
    });

    it("should log error and re-throw when axios request fails", async () => {
      const mockError = new ApiError("Not found", 404, {
        message: "Resource not found",
      });
      mockAxiosInstance.get.mockRejectedValueOnce(mockError);

      await expect(swrFetcher("/api/notfound")).rejects.toThrow(mockError);
    });

    it("should handle network errors", async () => {
      const networkError = new Error("Network Error");
      mockAxiosInstance.get.mockRejectedValueOnce(networkError);

      await expect(swrFetcher("/api/network-error")).rejects.toThrow(
        networkError
      );
    });

    it("should handle response with array data", async () => {
      const mockData = [{ id: 1 }, { id: 2 }];
      const mockResponse = {
        data: mockData,
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrFetcher("/api/list");

      expect(result).toEqual(mockData);
    });
  });

  describe("swrArrayFetcher", () => {
    it("should return array data when response is an array", async () => {
      const mockData = [{ id: 1 }, { id: 2 }];
      const mockResponse = {
        data: mockData,
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrArrayFetcher("/api/array");

      expect(result).toEqual(mockData);
      expect(Array.isArray(result)).toBe(true);
    });

    it("should return empty array when response is null", async () => {
      const mockResponse = {
        data: null,
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrArrayFetcher("/api/null");

      expect(result).toEqual([]);
      expect(Array.isArray(result)).toBe(true);
    });

    it("should return empty array when response is not an array", async () => {
      const mockResponse = {
        data: { message: "Not an array" },
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrArrayFetcher("/api/object");

      expect(result).toEqual([]);
      expect(Array.isArray(result)).toBe(true);
    });

    it("should return empty array when response is undefined", async () => {
      const mockResponse = {
        data: undefined,
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrArrayFetcher("/api/undefined");

      expect(result).toEqual([]);
      expect(Array.isArray(result)).toBe(true);
    });

    it("should propagate errors from swrFetcher", async () => {
      const mockError = new ApiError("Server Error", 500);
      mockAxiosInstance.get.mockRejectedValueOnce(mockError);

      await expect(swrArrayFetcher("/api/error")).rejects.toThrow(mockError);
    });
  });

  describe("fetcherCvs", () => {
    const cv = (id: string) => ({ id, cv_name: id });
    const page = (data: unknown[], extra: { total: number; limit: number; page: number }) => ({
      data: { data, totalPages: Math.ceil(extra.total / extra.limit), ...extra },
      status: 200,
    });

    it("loads every page after the first by the total, in order, each CV once", async () => {
      mockAxiosInstance.get.mockImplementation(async (url: string) => {
        if (url === "/api/v1/cvs?page=1&limit=2") return page([cv("a"), cv("b")], { total: 5, limit: 2, page: 1 });
        // "b" moved down a page meanwhile.
        if (url === "/api/v1/cvs?page=2&limit=2") return page([cv("b"), cv("c")], { total: 5, limit: 2, page: 2 });
        if (url === "/api/v1/cvs?page=3&limit=2") return page([cv("e")], { total: 5, limit: 2, page: 3 });
        throw new Error(`unexpected ${url}`);
      });

      const result = await fetcherCvs("/api/v1/cvs?page=1&limit=2");

      expect(result.map((row) => row.id)).toEqual(["a", "b", "c", "e"]);
      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(3);
    });

    it("asks for at most 3 later pages at once, and keeps the CVs in page order", async () => {
      let inFlight = 0;
      let mostInFlight = 0;
      mockAxiosInstance.get.mockImplementation(async (url: string) => {
        const at = Number(new URLSearchParams(url.split("?")[1]).get("page"));
        if (at === 1) return page([cv("p1")], { total: 8, limit: 1, page: 1 });
        inFlight += 1;
        mostInFlight = Math.max(mostInFlight, inFlight);
        // Later pages answer first.
        await new Promise((resolve) => setTimeout(resolve, (9 - at) * 2));
        inFlight -= 1;
        return page([cv(`p${at}`)], { total: 8, limit: 1, page: at });
      });

      const result = await fetcherCvs("/api/v1/cvs?page=1&limit=1");

      expect(result.map((row) => row.id)).toEqual(["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"]);
      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(8);
      expect(mostInFlight).toBe(3);
    });

    it("asks for one page when it holds every CV", async () => {
      mockAxiosInstance.get.mockResolvedValueOnce(page([cv("a"), cv("b")], { total: 2, limit: 100, page: 1 }));

      const result = await fetcherCvs("/api/v1/cvs?page=1&limit=100");

      expect(result.map((row) => row.id)).toEqual(["a", "b"]);
      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(1);
    });

    it("fails when a later page fails, and asks for no page after that", async () => {
      mockAxiosInstance.get
        .mockResolvedValueOnce(page([cv("a")], { total: 9, limit: 1, page: 1 }))
        .mockRejectedValueOnce(new Error("500"))
        .mockImplementation(async (url: string) => page([cv(url)], { total: 9, limit: 1, page: 3 }));

      await expect(fetcherCvs("/api/v1/cvs?page=1&limit=1")).rejects.toThrow("500");
      await new Promise((resolve) => setTimeout(resolve, 10));
      // The first page, then the three asked for together.
      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(4);
    });
  });

  describe("conditionalSwrFetcher", () => {
    it("should return swrFetcher when condition is true", () => {
      const fetcher = conditionalSwrFetcher(true);
      expect(fetcher).toBe(swrFetcher);
    });

    it("should return null when condition is false", () => {
      const fetcher = conditionalSwrFetcher(false);
      expect(fetcher).toBeNull();
    });

    it("should work with dynamic conditions", () => {
      let condition = false;
      let fetcher = conditionalSwrFetcher(condition);
      expect(fetcher).toBeNull();

      condition = true;
      fetcher = conditionalSwrFetcher(condition);
      expect(fetcher).toBe(swrFetcher);
    });
  });

  describe("integration scenarios", () => {
    it("should handle authentication errors appropriately", async () => {
      const authError = new ApiError("Unauthorized", 401, {
        message: "Token expired",
      });
      mockAxiosInstance.get.mockRejectedValueOnce(authError);

      await expect(swrFetcher("/api/protected")).rejects.toThrow(authError);
    });

    it("should handle server errors with proper logging", async () => {
      const serverError = new ApiError("Internal Server Error", 500, {
        message: "Database connection failed",
      });
      mockAxiosInstance.get.mockRejectedValueOnce(serverError);

      await expect(swrFetcher("/api/server-error")).rejects.toThrow(
        serverError
      );
    });

    it("should handle large response data logging", async () => {
      const largeData = Array.from({ length: 100 }, (_, i) => ({
        id: i,
        name: `Item ${i}`,
      }));
      const mockResponse = {
        data: largeData,
        status: 200,
      };

      mockAxiosInstance.get.mockResolvedValueOnce(mockResponse);

      const result = await swrFetcher("/api/large-data");

      expect(result).toEqual(largeData);
    });
  });
});
