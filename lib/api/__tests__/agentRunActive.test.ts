import { ApiError } from "../client";
import { chatRunActiveMessage } from "../agent";

const conflict = (body: unknown) => new ApiError("x", 409, { message: body as never });

describe("chatRunActiveMessage", () => {
  it("reads the server's words from the wrapped 409 CHAT_RUN_ACTIVE body", () => {
    expect(chatRunActiveMessage(conflict({ message: "Curri is still working on this chat.", code: "CHAT_RUN_ACTIVE" }))).toBe(
      "Curri is still working on this chat."
    );
  });

  it("is null for a 409 with another code, another status, a plain body or a non-API error", () => {
    expect(chatRunActiveMessage(conflict({ message: "Name taken", code: "NAME_TAKEN" }))).toBeNull();
    expect(chatRunActiveMessage(conflict("Curri is still working on this chat."))).toBeNull();
    expect(chatRunActiveMessage(new ApiError("x", 400, { message: { message: "m", code: "CHAT_RUN_ACTIVE" } }))).toBeNull();
    expect(chatRunActiveMessage(new Error("boom"))).toBeNull();
  });
});
