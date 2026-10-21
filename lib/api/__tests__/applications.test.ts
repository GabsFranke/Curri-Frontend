import { axiosInstance } from "../client";
import { createApplication } from "../applications";

jest.mock("../client", () => ({
  axiosInstance: { post: jest.fn() },
}));

const mockPost = axiosInstance.post as jest.Mock;

const application = { id: "app-1", posting_id: "posting-1", company_name: "Globex" };
const request = { posting_id: "posting-1", application_date: "2026-10-20", status: "APPLIED" as const };

describe("createApplication", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("says it made the application when the server answers 201", async () => {
    mockPost.mockResolvedValue({ status: 201, data: application });

    await expect(createApplication(request)).resolves.toEqual({ application, created: true });
    expect(mockPost).toHaveBeenCalledWith("/api/v1/applications", request);
  });

  it("says it found the posting's application when the server answers 200", async () => {
    mockPost.mockResolvedValue({ status: 200, data: application });

    await expect(createApplication(request)).resolves.toEqual({ application, created: false });
  });
});
