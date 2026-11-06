import { cancelTask, createStreamTicket, createTask, getActiveTaskForSession, getTaskStatus } from "../agent";
import { axiosInstance } from "../client";

jest.mock("../client", () => ({
  axiosInstance: { post: jest.fn(), get: jest.fn() },
}));

const post = axiosInstance.post as jest.Mock;
const get = axiosInstance.get as jest.Mock;

const image = (name: string) => new File(["x"], name, { type: "image/png" });
const sentForm = () => post.mock.calls[0][1] as FormData;

describe("createTask", () => {
  beforeEach(() => {
    post.mockReset();
    post.mockResolvedValue({ data: { taskId: "task-1" } });
  });

  it("appends each of the files under `files`, one append per file", async () => {
    const files = [image("a.png"), image("b.png"), image("c.png")];

    await expect(createTask({ user_message: "Design", context: { templateId: "t1" } }, undefined, files)).resolves.toEqual(
      { taskId: "task-1" }
    );

    expect(post).toHaveBeenCalledWith("/api/v1/agent/tasks", expect.any(FormData), { withCredentials: true });
    expect(sentForm().getAll("files")).toEqual(files);
    expect(sentForm().get("file")).toBeNull();
    expect(sentForm().get("user_message")).toBe("Design");
    expect(sentForm().get("context")).toBe(JSON.stringify({ templateId: "t1" }));
  });

  it("keeps the single `file` field for one attachment", async () => {
    const file = image("a.png");

    await createTask({ user_message: "Look" }, file);

    expect(sentForm().get("file")).toBe(file);
    expect(sentForm().getAll("files")).toEqual([]);
  });

  it("sends no file fields without attachments", async () => {
    await createTask({ user_message: "Hi" });

    expect(sentForm().has("file")).toBe(false);
    expect(sentForm().has("files")).toBe(false);
  });
});

describe("the chat task routes send the affinity cookie", () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: {} });
    get.mockReset().mockResolvedValue({ data: null });
  });

  it("asks for a stream ticket with credentials, and returns the ticket", async () => {
    post.mockResolvedValue({ data: { ticket: "abc" } });

    await expect(createStreamTicket("task-1")).resolves.toBe("abc");

    expect(post).toHaveBeenCalledWith("/api/v1/agent/tasks/task-1/stream-ticket", undefined, { withCredentials: true });
  });

  it("cancels with credentials", async () => {
    await cancelTask("task-1");

    expect(post).toHaveBeenCalledWith("/api/v1/agent/tasks/task-1/cancel", undefined, { withCredentials: true });
  });

  it("reads the status and the active task with credentials", async () => {
    await getTaskStatus("task-1");
    await getActiveTaskForSession("s1");

    expect(get).toHaveBeenCalledWith("/api/v1/agent/tasks/task-1/status", { withCredentials: true });
    expect(get).toHaveBeenCalledWith("/api/v1/agent/tasks/session/s1/active", { withCredentials: true });
  });
});
