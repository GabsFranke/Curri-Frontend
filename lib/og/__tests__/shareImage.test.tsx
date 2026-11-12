/**
 * The share image generator: next/og is replaced by a recorder, so the test
 * reads the element and options the generator would draw, with the real fonts.
 */

import type { ReactElement, ReactNode } from "react";
import { contentType, shareImage, size, titleSize } from "../shareImage";

interface Recorded {
  element: ReactElement;
  options: { width: number; height: number; fonts: { name: string; weight: number; data: Buffer }[] };
}

jest.mock("next/og", () => ({
  ImageResponse: class {
    constructor(
      public element: ReactElement,
      public options: unknown
    ) {}
  },
}));

/** Every string in a React element tree, in order. */
function texts(node: ReactNode): string[] {
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (node && typeof node === "object" && "props" in node) return texts((node as ReactElement<{ children?: ReactNode }>).props.children);
  return [];
}

describe("share image", () => {
  it("is 1200 by 630, a PNG", () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
  });

  it("draws the name, the label, the title and the domain, with both fonts", async () => {
    const image = (await shareImage({ label: "Features", title: "A title." })) as unknown as Recorded;
    expect(texts(image.element)).toEqual(["C", "Curri", "Features", "A title.", "curri-ai.com"]);
    expect(image.options).toMatchObject({ width: 1200, height: 630 });
    expect(image.options.fonts.map(({ name, weight }) => [name, weight])).toEqual([
      ["Bricolage Grotesque", 600],
      ["Geist Mono", 500],
    ]);
    image.options.fonts.forEach(({ data }) => expect(data.length).toBeGreaterThan(10_000));
  });

  it("sets the title smaller as it gets longer", () => {
    expect(titleSize("Resume templates")).toBe(72);
    expect(titleSize("x".repeat(61))).toBe(60);
    expect(titleSize("x".repeat(91))).toBe(52);
  });
});
