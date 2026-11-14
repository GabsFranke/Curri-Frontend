import { renderHook } from "@testing-library/react";
import useSWR from "swr";
import { isTemplateListKey, useMostUsedTemplates, useTemplateRows, useTemplateStylesInUse, useTemplates } from "../useTemplates";
import { rememberedTemplateImage } from "@/lib/templateImageMemo";

jest.mock("swr", () => ({ __esModule: true, default: jest.fn(), mutate: jest.fn() }));

// The module the hooks import (jest.setup mocks it), so a test can change the locale.
const nextIntl = jest.requireMock("next-intl");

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

describe("the templates in the visitor's locale", () => {
  afterEach(() => jest.restoreAllMocks());

  it("asks for no locale in the default one, which is the English a backend without translations answers", () => {
    renderHook(() => useTemplates({ limit: 24 }));
    renderHook(() => useTemplateRows({ by: "style", offset: 0, rows: 6, cards: 6 }));

    expect(mockUseSWR.mock.calls.map(([key]) => new URL(key as string, "http://x").searchParams.has("locale"))).toEqual([false, false]);
  });

  it("asks for the list and the rows in the locale, each a key of its own", () => {
    jest.spyOn(nextIntl, "useLocale").mockReturnValue("es");

    renderHook(() => useTemplates({ limit: 24 }));
    const list = keyOf();
    renderHook(() => useTemplateRows({ by: "photo", offset: 0, rows: 6, cards: 6 }));
    const rows = keyOf();

    expect(list.searchParams.get("locale")).toBe("es");
    expect(rows.searchParams.get("locale")).toBe("es");
    expect(isTemplateListKey(`${list.pathname}${list.search}`)).toBe(true);
    expect(isTemplateListKey(`${rows.pathname}${rows.search}`)).toBe(true);
  });
});

describe("isTemplateListKey", () => {
  it("matches lists, batches of rows and the most used, not the styles in use", () => {
    expect(isTemplateListKey("/api/v1/templates?page=1")).toBe(true);
    expect(isTemplateListKey("/api/v1/templates/rows?by=style")).toBe(true);
    expect(isTemplateListKey("/api/v1/templates/most-used?limit=6")).toBe(true);
    expect(isTemplateListKey("/api/v1/templates/styles-in-use")).toBe(false);
  });
});

describe("useTemplateRows", () => {
  const template = (id: string) => ({ id, name: id, thumbnailUrl: `https://img/${id}.png` });

  it("asks for one batch of rows with the view's shape", () => {
    renderHook(() => useTemplateRows({ by: "style", offset: 6, rows: 6, cards: 6, sort: "name_asc", photo: true, styleIds: ["modern", "classic"] }));

    const url = keyOf();
    expect(url.pathname).toBe("/api/v1/templates/rows");
    expect(Object.fromEntries(["by", "offset", "rows", "cards", "sort", "photo"].map((name) => [name, url.searchParams.get(name)]))).toEqual({
      by: "style",
      offset: "6",
      rows: "6",
      cards: "6",
      sort: "name_asc",
      photo: "true",
    });
    expect(url.searchParams.getAll("styleId")).toEqual(["modern", "classic"]);
  });

  it("sends no request while disabled", () => {
    renderHook(() => useTemplateRows({ by: "photo", offset: 0, rows: 6, cards: 6 }, false));
    expect(mockUseSWR.mock.calls.at(-1)[0]).toBeNull();
  });

  it("resolves each row's ids against the batch's templates, a template in two rows included", () => {
    mockUseSWR.mockReturnValue({
      data: {
        rows: [
          { group: "modern", label: "Modern", total: 2, templateIds: ["a", "b"] },
          { group: "classic", label: "Classic", total: 1, templateIds: ["a"] },
        ],
        templates: [template("a"), template("b")],
        totalRows: 9,
        nextOffset: 2,
      },
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });
    const { result } = renderHook(() => useTemplateRows({ by: "style", offset: 0, rows: 2, cards: 6 }));

    expect(result.current.rows.map((row) => [row.group, row.label, row.total, row.templates.map((item) => item.id)])).toEqual([
      ["modern", "Modern", 2, ["a", "b"]],
      ["classic", "Classic", 1, ["a"]],
    ]);
    expect(result.current.totalRows).toBe(9);
    expect(result.current.nextOffset).toBe(2);
    expect(rememberedTemplateImage("b")).toBe("https://img/b.png");
  });

  it("has no rows and no next batch until the response arrives", () => {
    const { result } = renderHook(() => useTemplateRows({ by: "style", offset: 0, rows: 6, cards: 6 }));
    expect(result.current).toMatchObject({ rows: [], totalRows: 0, nextOffset: null });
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

describe("useMostUsedTemplates", () => {
  it("asks for the most used, with the limit, and reads the raw array", () => {
    mockUseSWR.mockReturnValue({
      data: [{ id: "a", name: "A", cv_count: 3, thumbnailUrl: "https://img/most-used-a.png" }],
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });
    const { result } = renderHook(() => useMostUsedTemplates(6));

    expect(mockUseSWR.mock.calls.at(-1)[0]).toBe("/api/v1/templates/most-used?limit=6");
    expect(isTemplateListKey(mockUseSWR.mock.calls.at(-1)[0])).toBe(true);
    expect(result.current.templates.map((item) => [item.id, item.cv_count])).toEqual([["a", 3]]);
    expect(rememberedTemplateImage("a")).toBe("https://img/most-used-a.png");
  });

  it("is an empty list while loading or after a failure, and sends nothing while disabled", () => {
    mockUseSWR.mockReturnValue({ data: undefined, error: new Error("down"), isLoading: false, mutate: jest.fn() });
    const { result } = renderHook(() => useMostUsedTemplates(6));
    expect(result.current.templates).toEqual([]);

    renderHook(() => useMostUsedTemplates(6, false));
    expect(mockUseSWR.mock.calls.at(-1)[0]).toBeNull();
  });
});
