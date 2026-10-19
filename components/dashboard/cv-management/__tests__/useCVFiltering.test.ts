import { renderHook } from "@testing-library/react";
import { useCVFiltering } from "../hooks/useCVFiltering";
import { CvMetadata } from "../../cv-view/types/cv.types";
import { SortFields } from "../types";

const cv = (id: string, fields: Partial<CvMetadata>): CvMetadata => ({
  id,
  auth0_user_id: "user-1",
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-01"),
  ...fields,
});

const CVS = [
  cv("name", { cv_name: "Acme backend CV" }),
  cv("title", { cv_name: "Main", job_title: "Acme platform engineer" }),
  cv("company", { cv_name: "Other", company_name: "ACME Corp" }),
  cv("none", { cv_name: "Unrelated" }),
];

const search = (searchQuery: string, searchFields?: Parameters<typeof useCVFiltering>[0]["searchFields"]) =>
  renderHook(() =>
    useCVFiltering({
      cvs: CVS,
      filters: { searchQuery, tags: [], status: [], favorites: false },
      sortBy: SortFields.CV_NAME,
      sortOrder: "asc",
      searchFields,
    })
  ).result.current.filteredAndSortedCvs.map((item) => item.id);

describe("useCVFiltering search", () => {
  it("matches the CV name only by default (the CV List panel)", () => {
    expect(search("acme")).toEqual(["name"]);
  });

  it("also matches the job title and company when asked (the gallery)", () => {
    expect(search("acme", ["cv_name", "job_title", "company_name"])).toEqual(["name", "title", "company"]);
  });
});
