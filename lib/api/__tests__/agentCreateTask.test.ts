import { createTask } from "../agent";
import { axiosInstance } from "../client";

jest.mock("../client", () => ({
  axiosInstance: { post: jest.fn() },
}));

const post = axiosInstance.post as jest.Mock;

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

    expect(post).toHaveBeenCalledWith("/api/v1/agent/tasks", expect.any(FormData));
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
