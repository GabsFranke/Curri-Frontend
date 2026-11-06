/**
 * The shared pricing numbers and the receipt's arithmetic. Expected values are
 * worked out by hand from the per-CV and import prices.
 */

import { cvsFor, estimateMonth, formatMoney, GLM_SAVING_PERCENT, MODEL_PRICES, MONTHLY_PLAN, SIGNUP_CREDIT, TOP_UP_AMOUNTS } from "../pricing";

describe("pricing constants", () => {
  it("prices a CV and a profile import per model", () => {
    expect(MODEL_PRICES.glm).toEqual({ label: "GLM", cv: 0.35, profileImport: 0.2 });
    expect(MODEL_PRICES.claude).toEqual({ label: "Claude Sonnet", cv: 0.5, profileImport: 0.5 });
  });

  it("gives $5 on sign-up and $11 of credit a month for $10", () => {
    expect(SIGNUP_CREDIT).toBe(5);
    expect(MONTHLY_PLAN).toEqual({ price: 10, credits: 11 });
  });

  it("sells one-time top-ups of $10 and $100", () => {
    expect(TOP_UP_AMOUNTS).toEqual([10, 100]);
  });

  it("says a GLM CV costs 30% less than a Claude one", () => {
    expect(GLM_SAVING_PERCENT).toBe(30); // (0.50 - 0.35) / 0.50 = 30%
  });
});

describe("cvsFor", () => {
  it("turns the $5 sign-up credit into 14 GLM CVs or 10 Claude CVs", () => {
    expect(cvsFor(5, "glm")).toBe(14); // 5 / 0.35 = 14.29
    expect(cvsFor(5, "claude")).toBe(10); // 5 / 0.50 = 10
  });

  it("takes the profile import off first", () => {
    expect(cvsFor(5, "glm", true)).toBe(13); // 4.80 / 0.35 = 13.71
    expect(cvsFor(5, "claude", true)).toBe(9); // 4.50 / 0.50 = 9
    expect(cvsFor(11, "claude", true)).toBe(21); // 10.50 / 0.50 = 21
  });

  it("counts an exact fit as whole CVs, without float error", () => {
    expect(cvsFor(0.7, "glm")).toBe(2);
    expect(cvsFor(1, "claude")).toBe(2);
  });

  it("never goes below 0", () => {
    expect(cvsFor(0.1, "glm", true)).toBe(0);
    expect(cvsFor(0, "claude")).toBe(0);
  });
});

describe("estimateMonth", () => {
  it("covers 6 GLM CVs with an import inside the free credit", () => {
    expect(estimateMonth("glm", 6, true)).toEqual({
      importCost: 0.2,
      cvsCost: 2.1,
      subtotal: 2.3,
      credit: 2.3,
      due: 0,
      left: 2.7,
      monthlyCvs: 30, // 10.80 / 0.35 = 30.86
    });
  });

  it("leaves $1.50 to pay for 12 Claude CVs with an import", () => {
    expect(estimateMonth("claude", 12, true)).toEqual({
      importCost: 0.5,
      cvsCost: 6,
      subtotal: 6.5,
      credit: 5,
      due: 1.5,
      left: 0,
      monthlyCvs: 21, // 10.50 / 0.50 = 21
    });
  });

  it("leaves the import out when not chosen", () => {
    expect(estimateMonth("glm", 6, false)).toEqual({
      importCost: 0,
      cvsCost: 2.1,
      subtotal: 2.1,
      credit: 2.1,
      due: 0,
      left: 2.9,
      monthlyCvs: 31, // 11 / 0.35 = 31.43
    });
    expect(estimateMonth("claude", 1, false).monthlyCvs).toBe(22); // 11 / 0.50 = 22
  });

  it("rounds money to cents, with no float noise", () => {
    // 3 * 0.35 is 1.0499999999999998 in floating point.
    expect(estimateMonth("glm", 3, false).cvsCost).toBe(1.05);
    expect(estimateMonth("glm", 7, true).subtotal).toBe(2.65);
  });

  it("uses the whole credit at exactly $5", () => {
    const month = estimateMonth("claude", 9, true); // 0.50 + 9 * 0.50 = 5
    expect(month.credit).toBe(5);
    expect(month.due).toBe(0);
    expect(month.left).toBe(0);
  });
});

describe("formatMoney", () => {
  it.each([
    [4.82, "$4.82"],
    [0, "$0.00"],
    [10, "$10.00"],
    [2.7600000000000002, "$2.76"],
    [-1, "-$1.00"],
    [-0.001, "$0.00"],
  ])("shows %p as %s", (value, text) => {
    expect(formatMoney(value)).toBe(text);
  });
});
