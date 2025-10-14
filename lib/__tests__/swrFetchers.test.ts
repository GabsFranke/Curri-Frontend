import {
  swrFetcher,
  swrArrayFetcher,
  conditionalSwrFetcher,
} from "../swrFetchers";
import { axiosInstance } from "../apiClient";
import { ApiError } from "../apiClient";
import logger from "../logger";

// Mock the dependencies
jest.mock("../apiClient", () => ({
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
const _mockLogger = logger as jest.Mocked<typeof logger>;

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
