import { clearSignedInStorage } from "../signedInStorage";

describe("clearSignedInStorage", () => {
  it("removes the persisted chat, CV gallery and CV tab state, and nothing else", () => {
    localStorage.setItem("chat-session-storage", "{}");
    localStorage.setItem("cv-management-storage", "{}");
    localStorage.setItem("cv-view-storage", "{}");
    localStorage.setItem("theme", "dark");

    clearSignedInStorage();

    expect(localStorage.getItem("chat-session-storage")).toBeNull();
    expect(localStorage.getItem("cv-management-storage")).toBeNull();
    expect(localStorage.getItem("cv-view-storage")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("does not throw when storage is blocked", () => {
    const remove = jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => clearSignedInStorage()).not.toThrow();
    remove.mockRestore();
  });
});
