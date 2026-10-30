/**
 * The shared pricing numbers and the receipt's arithmetic. Expected values are
 * worked out by hand from the per-CV and import prices.
 */

import { cvsFor, estimateMonth, formatMoney, GLM_SAVING_PERCENT, MODEL_PRICES, MONTHLY_PLAN, SIGNUP_CREDIT, TOP_UP_AMOUNTS } from "../pricing";

describe("pricing constants", () => {
  it("prices a CV and a profile import per model", () => {
    expect(MODEL_PRICES.glm).toEqual({ label: "GLM", cv: 0.46, profileImport: 0.3 });
    expect(MODEL_PRICES.claude).toEqual({ label: "Claude Sonnet", cv: 1.56, profileImport: 1 });
  });

  it("gives $5 on sign-up and $11 of credit a month for $10", () => {
    expect(SIGNUP_CREDIT).toBe(5);
    expect(MONTHLY_PLAN).toEqual({ price: 10, credits: 11 });
  });

  it("sells one-time top-ups of $10 and $100", () => {
    expect(TOP_UP_AMOUNTS).toEqual([10, 100]);
  });

  it("says a GLM CV costs 71% less than a Claude one", () => {
    expect(GLM_SAVING_PERCENT).toBe(71); // (1.56 - 0.46) / 1.56 = 70.5%
  });
});

describe("cvsFor", () => {
  it("turns the $5 sign-up credit into 10 GLM CVs or 3 Claude CVs", () => {
    expect(cvsFor(5, "glm")).toBe(10); // 5 / 0.46 = 10.87
    expect(cvsFor(5, "claude")).toBe(3); // 5 / 1.56 = 3.21
  });

  it("takes the profile import off first", () => {
    expect(cvsFor(5, "glm", true)).toBe(10); // 4.70 / 0.46 = 10.22
    expect(cvsFor(5, "claude", true)).toBe(2); // 4.00 / 1.56 = 2.56
    expect(cvsFor(11, "claude", true)).toBe(6); // 10.00 / 1.56 = 6.41
  });

  it("counts an exact fit as whole CVs, without float error", () => {
    expect(cvsFor(0.92, "glm")).toBe(2);
    expect(cvsFor(3.12, "claude")).toBe(2);
  });

  it("never goes below 0", () => {
    expect(cvsFor(0.2, "glm", true)).toBe(0);
    expect(cvsFor(0, "claude")).toBe(0);
  });
});

describe("estimateMonth", () => {
  it("covers 6 GLM CVs with an import inside the free credit", () => {
    expect(estimateMonth("glm", 6, true)).toEqual({
      importCost: 0.3,
      cvsCost: 2.76,
      subtotal: 3.06,
      credit: 3.06,
      due: 0,
      left: 1.94,
      monthlyCvs: 23, // 10.70 / 0.46 = 23.26
    });
  });

  it("leaves $5.36 to pay for 6 Claude CVs with an import", () => {
    expect(estimateMonth("claude", 6, true)).toEqual({
      importCost: 1,
      cvsCost: 9.36,
      subtotal: 10.36,
      credit: 5,
      due: 5.36,
      left: 0,
      monthlyCvs: 6,
    });
  });

  it("leaves the import out when not chosen", () => {
    expect(estimateMonth("glm", 6, false)).toEqual({
      importCost: 0,
      cvsCost: 2.76,
      subtotal: 2.76,
      credit: 2.76,
      due: 0,
      left: 2.24,
      monthlyCvs: 23, // 11 / 0.46 = 23.91
    });
    expect(estimateMonth("claude", 1, false).monthlyCvs).toBe(7); // 11 / 1.56 = 7.05
  });

  it("rounds money to cents, with no float noise", () => {
    // 3 * 0.46 is 1.3800000000000001 in floating point.
    expect(estimateMonth("glm", 3, false).cvsCost).toBe(1.38);
    expect(estimateMonth("glm", 7, true).subtotal).toBe(3.52);
  });

  it("uses the whole credit at exactly $5", () => {
    const month = estimateMonth("claude", 4, true); // 1 + 4 * 1.56 = 7.24
    expect(month.credit).toBe(5);
    expect(month.due).toBe(2.24);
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
