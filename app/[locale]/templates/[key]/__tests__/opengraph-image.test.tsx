/**
 * One template's generated share image: its size, type and alt text, the
 * template's name under "Resume template", and the /templates image's words
 * for an unknown key or a failed read.
 */

import type { ReactElement, ReactNode } from "react";
import { templatesContent } from "@/app/[locale]/features/__tests__/englishContent.harness";
import { fetchPublicTemplate } from "@/lib/templates/publicTemplatesServer";
import Image, { alt, contentType, size } from "../opengraph-image";

jest.mock("next/og", () => ({
  ImageResponse: class {
    constructor(public element: ReactElement) {}
  },
}));
jest.mock("@/lib/templates/publicTemplatesServer", () => ({ fetchPublicTemplate: jest.fn() }));

const mockFetchOne = fetchPublicTemplate as jest.Mock;

/** Every string in a React element tree, in order. */
function texts(node: ReactNode): string[] {
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (node && typeof node === "object" && "props" in node) return texts((node as ReactElement<{ children?: ReactNode }>).props.children);
  return [];
}

/** The label and the title the image draws for a key. */
async function drawn(key: string) {
  const response = (await Image({ params: Promise.resolve({ locale: "en", key }) })) as unknown as { element: ReactElement };
  const [, , label, title] = texts(response.element);
  return { label, title };
}

describe("template share image", () => {
  it("is a 1200 by 630 PNG with alt text", () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
    expect(alt).toBe("Resume template | Curri");
  });

  it("draws the template's name under 'Resume template'", async () => {
    mockFetchOne.mockResolvedValue({ key: "strata", name: "Strata" });
    expect(await drawn("strata")).toEqual({ label: "Resume template", title: "Strata" });
    expect(mockFetchOne).toHaveBeenCalledWith("strata", "en");
  });

  it("draws the /templates image's words for an unknown key", async () => {
    mockFetchOne.mockResolvedValue(null);
    expect(await drawn("nope")).toEqual({ label: "Templates", title: templatesContent.title });
  });

  it("draws the /templates image's words when the read fails", async () => {
    mockFetchOne.mockRejectedValue(new Error("backend down"));
    expect(await drawn("strata")).toEqual({ label: "Templates", title: templatesContent.title });
  });
});
