import { act, renderHook } from "@testing-library/react";
import type { ItemVersion, ProfileItem } from "@/types/profile-schema.types";
import { useVersionStore } from "@/store/versionStore";
import * as versionApi from "@/lib/api/version";
import { useProfileSection, type ProfileData } from "../useProfileSection";

const mockMutate = jest.fn();
const mockSectionData: { active: ProfileItem<ProfileData>[]; drafts: ProfileItem<ProfileData>[] } = { active: [], drafts: [] };

jest.mock("@/hooks/useSection", () => ({
  useSection: () => ({ ...mockSectionData, isLoading: false, error: undefined, mutate: mockMutate }),
}));
jest.mock("@/hooks/useVersionHistory", () => ({
  useBulkVersionHistory: () => ({ data: undefined }),
  revalidateVersionHistory: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/lib/api/version", () => ({
  resolveConflict: jest.fn().mockResolvedValue({}),
  revertToVersion: jest.fn().mockResolvedValue({}),
  bulkPromoteDrafts: jest.fn().mockResolvedValue({ results: [], errors: [] }),
  bulkDeleteDrafts: jest.fn().mockResolvedValue({ successCount: 0, errors: [] }),
}));

const item = (id: string, canonicalId: string, status: "ACTIVE" | "DRAFT", data: ProfileData = {}): ProfileItem<ProfileData> => {
  const version: ItemVersion<ProfileData> = {
    id,
    auth0_user_id: "user-1",
    canonical_id: canonicalId,
    section_type: "EXPERIENCE",
    version: 1,
    parent_id: null,
    status,
    created_by: status === "DRAFT" ? "AGENT" : "USER",
    created_at: "2026-10-20T10:00:00.000Z",
    user_approved: status === "ACTIVE",
    user_edited: false,
    data,
  };
  return { version, data };
};

const store = {
  createItem: jest.fn(),
  updateActiveItem: jest.fn(),
  deleteItem: jest.fn(),
  acceptDraft: jest.fn(),
  rejectDraft: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockMutate.mockResolvedValue(undefined);
  mockSectionData.active = [];
  mockSectionData.drafts = [];
  store.createItem.mockResolvedValue(item("new", "experience-new", "ACTIVE"));
  store.updateActiveItem.mockResolvedValue({});
  useVersionStore.setState(store);
});

describe("useProfileSection", () => {
  it("groups each entry with the drafts Curri made of it", () => {
    mockSectionData.active = [item("a1", "experience-1", "ACTIVE"), item("a2", "experience-2", "ACTIVE")];
    mockSectionData.drafts = [item("d1", "experience-2", "DRAFT"), item("d2", "experience-3", "DRAFT")];

    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    expect(result.current.entries.map((entry) => [entry.canonicalId, entry.active?.version.id ?? null, entry.drafts.map((d) => d.version.id)])).toEqual([
      ["experience-1", "a1", []],
      ["experience-2", "a2", ["d1"]],
      ["experience-3", null, ["d2"]],
    ]);
  });

  it("saves a new version with blank details, empty metrics and stale evidence cleaned out", async () => {
    mockSectionData.active = [item("a1", "experience-1", "ACTIVE")];
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    await act(() =>
      result.current.save(result.current.entries[0], {
        highlights: ["Shipped the app"],
        metadata: {
          evidence: [
            { highlight: 0, skills: ["React", ""], metric: "" },
            { highlight: 4, skills: ["Old"] },
          ],
          details: [{ key: "Notice period", value: "" }],
        },
      })
    );

    expect(store.updateActiveItem).toHaveBeenCalledWith("EXPERIENCE", "experience-1", {
      highlights: ["Shipped the app"],
      metadata: { evidence: [{ highlight: 0, skills: ["React"] }], details: [] },
    });
    expect(mockMutate).toHaveBeenCalled();
  });

  it("creates the item of a single section that has none yet", async () => {
    const { result } = renderHook(() => useProfileSection("ABOUT_ME"));

    await act(() => result.current.save(null, { name: "Maya" }));

    expect(store.createItem).toHaveBeenCalledWith("ABOUT_ME", { name: "Maya" }, "USER");
  });

  it("accepts a single draft with the store and settles a conflict for the chosen draft", async () => {
    mockSectionData.active = [item("a1", "experience-1", "ACTIVE"), item("a2", "experience-2", "ACTIVE")];
    mockSectionData.drafts = [
      item("d1", "experience-1", "DRAFT"),
      item("d2", "experience-2", "DRAFT"),
      item("d3", "experience-2", "DRAFT"),
    ];
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));
    const [single, conflict] = result.current.entries;

    await act(() => result.current.accept(single, single.drafts[0]));
    expect(store.acceptDraft).toHaveBeenCalledWith("d1");

    await act(() => result.current.accept(conflict, conflict.drafts[1]));
    expect(versionApi.resolveConflict).toHaveBeenCalledWith("experience-2", "d3");
  });

  it("restores an earlier version through the revert endpoint", async () => {
    mockSectionData.active = [item("a1", "experience-1", "ACTIVE")];
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    await act(() => result.current.restore(result.current.entries[0], "v0"));

    expect(versionApi.revertToVersion).toHaveBeenCalledWith("experience-1", "v0");
  });
});
