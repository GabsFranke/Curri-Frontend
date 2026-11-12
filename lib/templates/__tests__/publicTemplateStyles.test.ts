import { cutAtWord } from "../publicTemplateStyles";

describe("cutAtWord", () => {
  it("leaves a short text as it is", () => {
    expect(cutAtWord("A short one.", 160)).toBe("A short one.");
  });

  it("cuts a long text at a word boundary within the limit, adding nothing", () => {
    const text = "word ".repeat(60).trim();

    const cut = cutAtWord(text, 160);

    expect(cut.length).toBeLessThanOrEqual(160);
    expect(cut).toBe("word ".repeat(32).trim());
    expect(text.startsWith(cut)).toBe(true);
  });

  it("keeps a word that ends exactly at the limit", () => {
    expect(cutAtWord("alpha beta gamma", 10)).toBe("alpha beta");
  });

  it("cuts one long word at the limit", () => {
    expect(cutAtWord("x".repeat(200), 160)).toBe("x".repeat(160));
  });
});
