import { axiosInstance } from "../client";
import { bulkCvAction } from "../cv";

jest.mock("../client", () => ({
  axiosInstance: { post: jest.fn() },
}));

const mockPost = axiosInstance.post as jest.Mock;

describe("bulkCvAction", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPost.mockResolvedValue({ data: { succeeded: ["a"], failed: [{ id: "b", reason: "not_found" }] } });
  });

  it("posts the action and ids to /cvs/bulk and returns the body", async () => {
    const result = await bulkCvAction("archive", ["a", "b"]);

    expect(mockPost).toHaveBeenCalledWith("/api/v1/cvs/bulk", { action: "archive", ids: ["a", "b"] });
    expect(result).toEqual({ succeeded: ["a"], failed: [{ id: "b", reason: "not_found" }] });
  });

  it("sends tags only when given", async () => {
    await bulkCvAction("add_tags", ["a"], ["remote"]);

    expect(mockPost).toHaveBeenCalledWith("/api/v1/cvs/bulk", {
      action: "add_tags",
      ids: ["a"],
      tags: ["remote"],
    });
  });
});
