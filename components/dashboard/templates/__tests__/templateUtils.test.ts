import { ApiError } from "@/lib/api/client";
import { serverMessage } from "../templateUtils";

describe("serverMessage", () => {
  it("reads a plain text message", () => {
    expect(serverMessage(new ApiError("x", 400, { message: "Name taken" }))).toBe("Name taken");
  });

  it("reads the message inside the body the backend's exception filter wraps", () => {
    const error = new ApiError("x", 400, {
      message: { message: "The photo must be a JPEG, PNG or WebP image" },
    });

    expect(serverMessage(error)).toBe("The photo must be a JPEG, PNG or WebP image");
  });

  it("gives nothing for a server failure, another error or an empty message", () => {
    expect(serverMessage(new ApiError("x", 500, { message: "Internals" }))).toBeNull();
    expect(serverMessage(new Error("x"))).toBeNull();
    expect(serverMessage(new ApiError("x", 400, { message: "" }))).toBeNull();
    expect(serverMessage(new ApiError("x", 400, { message: {} }))).toBeNull();
  });
});
