import { isEmpty } from "../requiredFields";

describe("isEmpty", () => {
  it("should return true for null, undefined, and empty string", () => {
    expect(isEmpty(null)).toBe(true);
    expect(isEmpty(undefined)).toBe(true);
    expect(isEmpty("")).toBe(true);
  });

  it("should return false for non-empty values", () => {
    expect(isEmpty("test")).toBe(false);
    expect(isEmpty(0)).toBe(false);
    expect(isEmpty(false)).toBe(false);
    expect(isEmpty([])).toBe(false);
    expect(isEmpty({})).toBe(false);
  });
});
