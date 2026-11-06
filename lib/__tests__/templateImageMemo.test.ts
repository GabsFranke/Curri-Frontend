import { rememberTemplateImages, rememberedTemplateImage } from "../templateImageMemo";

describe("templateImageMemo", () => {
  it("remembers the first page image, else the card image", () => {
    rememberTemplateImages([
      { id: "a", thumbnailUrl: "card-a", previewPageUrls: ["page-a", "page-a-2"] },
      { id: "b", thumbnailUrl: "card-b", previewPageUrls: [] },
      { id: "c", thumbnailUrl: "card-c" },
    ]);

    expect(rememberedTemplateImage("a")).toBe("page-a");
    expect(rememberedTemplateImage("b")).toBe("card-b");
    expect(rememberedTemplateImage("c")).toBe("card-c");
  });

  it("knows nothing of a template it has not seen, and ignores one without an image", () => {
    rememberTemplateImages([{ id: "no-image", previewPageUrls: [] }]);

    expect(rememberedTemplateImage("no-image")).toBeUndefined();
    expect(rememberedTemplateImage("unseen")).toBeUndefined();
    expect(rememberedTemplateImage(null)).toBeUndefined();
  });

  it("takes the newer image when a template is seen again", () => {
    rememberTemplateImages([{ id: "d", thumbnailUrl: "old" }]);
    rememberTemplateImages([{ id: "d", thumbnailUrl: "old", previewPageUrls: ["new-page"] }]);

    expect(rememberedTemplateImage("d")).toBe("new-page");
  });
});
