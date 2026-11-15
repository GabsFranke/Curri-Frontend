import { renderHook } from "@testing-library/react";
import useSWR from "swr";
import { templateKey, useTemplateData } from "../useTemplateData";

jest.mock("swr", () => ({ __esModule: true, default: jest.fn(), mutate: jest.fn() }));

const mockUseSWR = useSWR as unknown as jest.Mock;

beforeEach(() => {
  mockUseSWR.mockReset();
  mockUseSWR.mockReturnValue({ data: undefined, error: undefined, isLoading: false, mutate: jest.fn() });
});

describe("templateKey", () => {
  it("is the template's own path, which the editor's updates are keyed on", () => {
    expect(templateKey("tpl-1")).toBe("/api/v1/templates/tpl-1");
    expect(templateKey("tpl-1", "en")).toBe("/api/v1/templates/tpl-1");
  });

  it("names a locale other than the default, for a read that shows the template", () => {
    expect(templateKey("tpl-1", "es")).toBe("/api/v1/templates/tpl-1?locale=es");
  });
});

describe("useTemplateData", () => {
  it("reads the template, in the locale when one is given, and nothing without an id", () => {
    renderHook(() => useTemplateData("tpl-1"));
    renderHook(() => useTemplateData("tpl-1", "fr"));
    renderHook(() => useTemplateData(null, "fr"));

    expect(mockUseSWR.mock.calls.map(([key]) => key)).toEqual(["/api/v1/templates/tpl-1", "/api/v1/templates/tpl-1?locale=fr", null]);
  });
});
