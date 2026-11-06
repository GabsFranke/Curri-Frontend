import { renderHook } from "@testing-library/react";
import useSWR from "swr";
import { isTemplateListKey, useTemplateStylesInUse, useTemplates } from "../useTemplates";

jest.mock("swr", () => ({ __esModule: true, default: jest.fn(), mutate: jest.fn() }));

const mockUseSWR = useSWR as unknown as jest.Mock;

beforeEach(() => {
  mockUseSWR.mockReset();
  mockUseSWR.mockReturnValue({ data: undefined, error: undefined, isLoading: false, mutate: jest.fn() });
});

const keyOf = () => new URL(mockUseSWR.mock.calls.at(-1)[0] as string, "http://x");

describe("useTemplates", () => {
  it("asks for the sort, the photo filter and every style", () => {
    renderHook(() => useTemplates({ group: "ats", q: " serif ", sort: "name_desc", photo: true, styleIds: ["modern", "classic"], page: 2, limit: 24 }));

    const url = keyOf();
    expect(url.pathname).toBe("/api/v1/templates");
    expect(url.searchParams.get("sort")).toBe("name_desc");
    expect(url.searchParams.get("photo")).toBe("true");
    expect(url.searchParams.getAll("styleId")).toEqual(["modern", "classic"]);
    expect(url.searchParams.get("group")).toBe("ats");
    expect(url.searchParams.get("q")).toBe("serif");
    expect(url.searchParams.get("page")).toBe("2");
    expect(isTemplateListKey(mockUseSWR.mock.calls.at(-1)[0])).toBe(true);
  });

  it("leaves out what is not asked for", () => {
    renderHook(() => useTemplates({ group: "yours", photo: false, styleIds: [] }));

    const url = keyOf();
    expect(url.searchParams.has("sort")).toBe(false);
    expect(url.searchParams.has("photo")).toBe(false);
    expect(url.searchParams.has("styleId")).toBe(false);
  });
});

describe("useTemplateStylesInUse", () => {
  it("reads the styles in use, and an empty list while loading", () => {
    const { result, rerender } = renderHook(() => useTemplateStylesInUse());
    expect(mockUseSWR.mock.calls.at(-1)[0]).toBe("/api/v1/templates/styles-in-use");
    expect(result.current.styles).toEqual([]);

    mockUseSWR.mockReturnValue({ data: [{ id: "modern", name: "Modern", count: 3 }], error: undefined, isLoading: false });
    rerender();
    expect(result.current.styles).toEqual([{ id: "modern", name: "Modern", count: 3 }]);
  });
});
