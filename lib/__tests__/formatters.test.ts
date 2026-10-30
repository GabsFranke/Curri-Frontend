import { formatCredit, formatCreditCompact } from "../formatters";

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

describe("formatCreditCompact", () => {
  it("keeps the cents under $10", () => {
    expect(formatCreditCompact(482)).toBe("$4.82");
    expect(formatCreditCompact(0)).toBe("$0.00");
    expect(formatCreditCompact(999.8086)).toBe("$9.99");
  });

  it("shows whole dollars, rounded down, from $10 to $999", () => {
    expect(formatCreditCompact(4572)).toBe("$45");
    expect(formatCreditCompact(1000)).toBe("$10");
    expect(formatCreditCompact(99999)).toBe("$999");
  });

  it("shows thousands, rounded down, from $1,000", () => {
    expect(formatCreditCompact(123456)).toBe("$1.2k");
    expect(formatCreditCompact(999999)).toBe("$9.9k");
    expect(formatCreditCompact(1234567)).toBe("$12k");
    expect(formatCreditCompact(12345678)).toBe("$123k");
  });

  it("says a balance under a cent is above zero", () => {
    expect(formatCreditCompact(0.5)).toBe("<1¢");
  });

  it("never needs more than five characters", () => {
    for (const cents of [0, 482, 999.99, 4572, 99999, 100000, 999999, 9999999, 99999999]) {
      expect(formatCreditCompact(cents).length).toBeLessThanOrEqual(5);
    }
  });
});
