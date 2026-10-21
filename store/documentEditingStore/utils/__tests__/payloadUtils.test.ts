import type { DocumentData } from "../../types";
import type { Template } from "@/types/style.types";
import { createSavePayload } from "../payloadUtils";

const template = (overrides: Partial<Template> = {}): DocumentData<Template> => ({
  id: "tpl-1",
  auth0_user_id: "user-1",
  created_at: new Date("2026-10-01"),
  updated_at: new Date("2026-10-01"),
  name: "Modern",
  description: "Two columns",
  is_public: false,
  preview_image_url: "https://storage.example.com/thumbnails/user-1/templates/template-tpl-1.jpg",
  ...overrides,
});

describe("createSavePayload for a template", () => {
  it("sends the fields that changed, never the preview image (the server writes it)", () => {
    const original = template();
    const current = template({
      name: "Modern 2",
      preview_image_url: "https://storage.example.com/thumbnails/other-user/templates/template-tpl-9.jpg",
    });

    expect(createSavePayload(current, original, "template")).toEqual({ name: "Modern 2" });
  });

  it("sends nothing when only the preview image changed", () => {
    const current = template({ preview_image_url: "https://storage.example.com/elsewhere.jpg" });

    expect(createSavePayload(current, template(), "template")).toEqual({});
  });
});
