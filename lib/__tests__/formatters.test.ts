import { formatCredit } from "../formatters";

describe("formatCredit", () => {
  it("shows dollars and cents", () => {
    expect(formatCredit(482)).toBe("$4.82");
    expect(formatCredit(0)).toBe("$0.00");
    expect(formatCredit(123456)).toBe("$1,234.56");
  });

  it("rounds a balance down to the cent, never up", () => {
    expect(formatCredit(1482.37)).toBe("$14.82");
    expect(formatCredit(999.8086)).toBe("$9.99");
    expect(formatCredit(46.99)).toBe("$0.46");
  });

  it("keeps a whole cent that float arithmetic left a hair under", () => {
    expect(formatCredit(482.99999999)).toBe("$4.83");
  });

  it("shows a balance above zero and under a cent as <$0.01", () => {
    expect(formatCredit(0.5)).toBe("<$0.01");
    expect(formatCredit(0.0001)).toBe("<$0.01");
    expect(formatCredit(1)).toBe("$0.01");
  });
});
