import type { PublicTemplate } from "@/components/features/types";
import { cutAtWord, styleGroups, styleSectionId, styleSlug } from "../publicTemplateStyles";

const template = (n: number, styles: string[]): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: null,
  styles,
  has_photo_spot: false,
  card: "",
  pages: [],
});

describe("styleSlug", () => {
  it("makes an address of a style name", () => {
    expect(styleSlug("Modern")).toBe("modern");
    expect(styleSlug("3D")).toBe("3d");
    expect(styleSlug("Two  Column!")).toBe("two-column");
    expect(styleSectionId("ATS")).toBe("style-ats");
  });
});

describe("styleGroups", () => {
  it("keeps styles used by three or more templates, most used first, ties by name", () => {
    const list = [
      template(0, ["Modern", "Photo"]),
      template(1, ["Modern", "Classic"]),
      template(2, ["Modern", "Classic", "Photo"]),
      template(3, ["Classic", "Photo"]),
      template(4, ["Rare", "Rare"]),
      template(5, ["3D"]),
    ];

    const groups = styleGroups(list);

    expect(groups.map(({ style, templates }) => [style, templates.length])).toEqual([
      ["Classic", 3],
      ["Modern", 3],
      ["Photo", 3],
    ]);
    expect(groups[1].templates.map(({ id }) => id)).toEqual(["tpl-0", "tpl-1", "tpl-2"]);
  });
});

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
