import { getSessionTodos } from "../agent";
import { axiosInstance } from "../client";

jest.mock("../client", () => ({
  axiosInstance: { get: jest.fn() },
}));

const get = axiosInstance.get as jest.Mock;

describe("getSessionTodos", () => {
  beforeEach(() => get.mockReset());

  it("returns the session's todos", async () => {
    const todos = [{ id: "t1", content: "Tailor", status: "pending", owner: null, details: null }];
    get.mockResolvedValue({ status: 200, data: todos });
    await expect(getSessionTodos("s1")).resolves.toEqual(todos);
  });

  it("treats a 404 (a chat with no session yet) as no todos", async () => {
    get.mockResolvedValue({ status: 404, data: { message: "Session not found" } });
    await expect(getSessionTodos("new-chat")).resolves.toEqual([]);
  });

  it("does not let a 404 reach the error logging", async () => {
    get.mockResolvedValue({ status: 200, data: [] });
    await getSessionTodos("s1");
    const { validateStatus } = get.mock.calls[0][1];
    expect(validateStatus(404)).toBe(true);
    expect(validateStatus(500)).toBe(false);
    expect(validateStatus(200)).toBe(true);
  });
});
