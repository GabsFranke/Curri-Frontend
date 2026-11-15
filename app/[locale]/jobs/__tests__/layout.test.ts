import { existsSync } from "fs";
import path from "path";

describe("job board route", () => {
  // The site's navbar is the board's only header: its Jobs link, and Login carrying the board's search.
  it("has no layout of its own, so no second header under the navbar", () => {
    expect(existsSync(path.join(__dirname, "..", "layout.tsx"))).toBe(false);
  });
});
