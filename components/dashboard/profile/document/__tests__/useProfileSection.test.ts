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
  updateDraft: jest.fn().mockResolvedValue({}),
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

/** A promise the test settles by hand. */
const deferred = <T = unknown>() => {
  let resolve: (value: T) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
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
  store.acceptDraft.mockResolvedValue({});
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

  it("orders entries by display order, then latest start date, then the server's order, so an edit does not move one", () => {
    mockSectionData.active = [
      // The server sends the latest version first: this one was just edited.
      item("a1", "experience-old", "ACTIVE", { start_date: "2019-01-01" }),
      item("a2", "experience-none", "ACTIVE", {}),
      item("a3", "experience-new", "ACTIVE", { start_date: "2024-05-01" }),
      item("a4", "experience-pinned", "ACTIVE", { start_date: "2010-01-01", display_order: 0 }),
      item("a5", "experience-blank", "ACTIVE", {}),
    ];

    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    expect(result.current.entries.map((entry) => entry.canonicalId)).toEqual([
      "experience-pinned",
      "experience-new",
      "experience-old",
      "experience-none",
      "experience-blank",
    ]);
  });

  it("saves a new version with blank details, empty metrics and stale evidence cleaned out", async () => {
    mockSectionData.active = [item("a1", "experience-clean", "ACTIVE")];
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    await act(() =>
      result.current.save(result.current.entries[0], () => ({
        highlights: ["Shipped the app"],
        metadata: {
          evidence: [
            { highlight: 0, skills: ["React", ""], metric: "" },
            { highlight: 4, skills: ["Old"] },
          ],
          // Details are About Me's: anywhere else they are kept as they are.
          details: [{ key: "Notice period", value: "" }],
        },
      }))
    );

    expect(store.updateActiveItem).toHaveBeenCalledWith("EXPERIENCE", "experience-clean", {
      highlights: ["Shipped the app"],
      metadata: { evidence: [{ highlight: 0, skills: ["React"] }], details: [{ key: "Notice period", value: "" }] },
    });
    expect(mockMutate).toHaveBeenCalled();
  });

  it("shows a save at once in the section data, before the server answers", async () => {
    mockSectionData.active = [item("a1", "experience-show", "ACTIVE", { job_title: "Dev" })];
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    await act(() => result.current.save(result.current.entries[0], (current) => ({ ...current, job_title: "Lead" })));

    const [update, options] = mockMutate.mock.calls[0];
    expect(options).toEqual({ revalidate: false });
    expect(update({ active: mockSectionData.active, drafts: [] }).active[0].data).toEqual({ job_title: "Lead" });
  });

  it("runs two quick saves one after another, the second on top of the first", async () => {
    mockSectionData.active = [item("a1", "experience-quick", "ACTIVE", { job_title: "Dev", location: "Remote" })];
    const first = deferred();
    store.updateActiveItem.mockReturnValueOnce(first.promise);
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));
    const entry = result.current.entries[0];

    let one: Promise<string> = Promise.resolve("");
    let two: Promise<string> = Promise.resolve("");
    act(() => {
      one = result.current.save(entry, (current) => ({ ...current, job_title: "Lead" }));
      two = result.current.save(entry, (current) => ({ ...current, location: "Berlin" }));
    });
    // The second waits for the first, so the two never race for one version number.
    await act(async () => {});
    expect(store.updateActiveItem).toHaveBeenCalledTimes(1);

    await act(async () => {
      first.resolve({});
      await one;
      await two;
    });
    expect(store.updateActiveItem).toHaveBeenCalledTimes(2);
    expect(store.updateActiveItem.mock.calls[1][2]).toEqual({ job_title: "Lead", location: "Berlin" });
    // The page shows the server's data again once, after the last save.
    expect(mockMutate.mock.calls.filter((call) => call.length === 0)).toHaveLength(1);
  });

  it("shares the line between components over the same item, and writes About Me's details as plain keys", async () => {
    const about = { name: "Maya", description: "Old", metadata: { details: [{ key: "Visa", value: "EU" }] } };
    mockSectionData.active = [item("a1", "about_me-1", "ACTIVE", about)];
    const first = deferred();
    store.updateActiveItem.mockReturnValueOnce(first.promise);
    const entryHook = renderHook(() => useProfileSection("ABOUT_ME"));
    const otherHook = renderHook(() => useProfileSection("ABOUT_ME"));

    let one: Promise<string> = Promise.resolve("");
    let two: Promise<string> = Promise.resolve("");
    act(() => {
      one = entryHook.result.current.save(entryHook.result.current.entries[0], (current) => ({ ...current, description: "New" }));
      two = otherHook.result.current.save(otherHook.result.current.entries[0], (current) => ({
        ...current,
        metadata: { ...(current.metadata as object), languages: ["English"] },
      }));
    });
    await act(async () => {
      first.resolve({});
      await one;
      await two;
    });

    expect(store.updateActiveItem).toHaveBeenCalledTimes(2);
    expect(store.updateActiveItem.mock.calls[0][2]).toEqual({ name: "Maya", description: "New", metadata: { Visa: "EU" } });
    expect(store.updateActiveItem.mock.calls[1][2]).toEqual({ name: "Maya", description: "New", metadata: { Visa: "EU", languages: ["English"] } });
  });

  it("does not repeat a failed save's change in the next one", async () => {
    mockSectionData.active = [item("a1", "experience-fail", "ACTIVE", { job_title: "Dev", location: "Remote" })];
    const first = deferred();
    store.updateActiveItem.mockReturnValueOnce(first.promise);
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));
    const entry = result.current.entries[0];

    let one: Promise<string> = Promise.resolve("");
    let two: Promise<string> = Promise.resolve("");
    act(() => {
      one = result.current.save(entry, (current) => ({ ...current, job_title: "x".repeat(500) }));
      two = result.current.save(entry, (current) => ({ ...current, location: "Berlin" }));
    });
    await act(async () => {
      first.reject(new Error("Too long"));
      await expect(one).rejects.toThrow("Too long");
      await two;
    });

    expect(store.updateActiveItem.mock.calls[1][2]).toEqual({ job_title: "Dev", location: "Berlin" });
  });

  it("creates the item of a single section that has none yet, and updates it from then on", async () => {
    const created = deferred();
    store.createItem.mockReturnValueOnce(created.promise);
    const { result } = renderHook(() => useProfileSection("SKILLS_SUMMARY"));

    let one: Promise<string> = Promise.resolve("");
    let two: Promise<string> = Promise.resolve("");
    act(() => {
      one = result.current.save(null, () => ({ description: "Builds web apps" }));
      two = result.current.save(null, (current) => ({ ...current, highlights: ["React and TypeScript"] }));
    });
    await act(async () => {
      created.resolve(item("s1", "skills_summary-1", "ACTIVE"));
      await one;
      await two;
    });

    expect(store.createItem).toHaveBeenCalledTimes(1);
    expect(store.createItem).toHaveBeenCalledWith("SKILLS_SUMMARY", { description: "Builds web apps" }, "USER");
    expect(store.updateActiveItem).toHaveBeenCalledWith("SKILLS_SUMMARY", "skills_summary-1", {
      description: "Builds web apps",
      highlights: ["React and TypeScript"],
    });
  });

  it("creates a new list entry on its first save and resolves to its canonical ID", async () => {
    store.createItem.mockResolvedValueOnce(item("n1", "experience-made", "ACTIVE"));
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    let id = "";
    await act(async () => {
      id = await result.current.save(null, () => ({ job_title: "Dev" }), "new-1");
    });
    await act(() => result.current.save(null, (current) => ({ ...current, company_name: "Acme" }), "new-1"));

    expect(id).toBe("experience-made");
    expect(store.createItem).toHaveBeenCalledTimes(1);
    expect(store.updateActiveItem).toHaveBeenCalledWith("EXPERIENCE", "experience-made", { job_title: "Dev", company_name: "Acme" });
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

  it("revises a draft in place with one change undone, and accepts what is left when asked", async () => {
    mockSectionData.active = [item("a1", "experience-1", "ACTIVE")];
    mockSectionData.drafts = [item("d1", "experience-1", "DRAFT")];
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));
    const [entry] = result.current.entries;

    await act(() => result.current.reviseDraft(entry, entry.drafts[0], { job_title: "Dev" }));
    expect(versionApi.updateDraft).toHaveBeenCalledWith("d1", { job_title: "Dev" }, true);
    expect(store.acceptDraft).not.toHaveBeenCalled();

    await act(() => result.current.reviseDraft(entry, entry.drafts[0], { job_title: "Dev" }, true));
    expect(store.acceptDraft).toHaveBeenCalledWith("d1");
  });

  it("restores an earlier version through the revert endpoint", async () => {
    mockSectionData.active = [item("a1", "experience-1", "ACTIVE")];
    const { result } = renderHook(() => useProfileSection("EXPERIENCE"));

    await act(() => result.current.restore(result.current.entries[0], "v0"));

    expect(versionApi.revertToVersion).toHaveBeenCalledWith("experience-1", "v0");
  });
});
