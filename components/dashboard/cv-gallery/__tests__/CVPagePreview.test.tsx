import React from "react";
import { render } from "@testing-library/react";
import { CvStatus, type CvMetadata } from "../../cv-view/types/cv.types";
import CVPagePreview from "../CVPagePreview";

jest.mock("@/hooks/useCvThumbnail", () => ({ useCvThumbnail: () => ({ thumbnailUrl: undefined }) }));

const cv: CvMetadata = {
  id: "cv-1",
  auth0_user_id: "user-1",
  cv_name: "Frontend CV",
  status: CvStatus.DRAFT,
  thumbnailUrl: "https://storage.example.com/thumbnails/user-1/cv-1.webp",
  created_at: new Date("2026-10-01"),
  updated_at: new Date("2026-10-01"),
};

describe("CVPagePreview", () => {
  it("loads its thumbnail only as it comes near the screen, and decodes it without holding up the page", () => {
    const { container } = render(<CVPagePreview cv={cv} />);
    const image = container.querySelector("img");

    expect(image).toHaveAttribute("src", cv.thumbnailUrl);
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
  });
});
