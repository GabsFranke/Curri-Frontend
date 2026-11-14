/**
 * Curri's writes to a CV (UPDATE_CV_SECTION, FOCUS_CV): which become tracked
 * changes, which are a CV being written, and that they are not unsaved changes.
 */

import { act, renderHook } from "@testing-library/react";
import { useUiActionHandler } from "../useUiActionHandler";
import { useUiStore } from "@/store/uiStore";
import { useChatStore } from "@/store/chatStore";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import type { DocumentData } from "@/store/documentEditingStore/types";
import type { UiAction } from "@/lib/api/agent";

jest.mock("swr", () => ({ ...jest.requireActual("swr"), mutate: jest.fn(() => Promise.resolve(undefined)) }));
jest.mock("@/store/uiStore");
jest.mock("@/store/cvViewStore", () => ({
  useCvViewStore: Object.assign(jest.fn(), { getState: () => ({ optimisticallyUpdateCvData: jest.fn() }) }),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const SESSION = "session-1";
const setRun = (streamState: "streaming" | "idle" | "closed", session = SESSION) =>
  act(() => {
    useChatStore.setState((state) => ({
      sessions: { ...state.sessions, [session]: { streamState, messages: [] } } as unknown as ReturnType<
        typeof useChatStore.getState
      >["sessions"],
    }));
  });

const loadCv = (cvId: string, content: Record<string, unknown>) =>
  useDocumentEditingStore
    .getState()
    .initializeDocument(cvId, { id: cvId, preview_content: content } as unknown as DocumentData, "cv");

const section = (cvId: string, name: string, content: unknown, updatedAt?: string): UiAction => ({
  id: `${cvId}-${name}`,
  type: "UPDATE_CV_SECTION",
  payload: { cvId, section: name, content, ...(updatedAt ? { updated_at: updatedAt } : {}) },
});

describe("useUiActionHandler - Curri writing a CV", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    const showSnackbar = jest.fn();
    (useUiStore as unknown as jest.Mock).mockImplementation((select: (state: unknown) => unknown) => select({ showSnackbar }));
    useCvSuggestionStore.setState({ byCv: {}, parked: {}, writing: {}, runs: {}, wrote: {} });
    useChatStore.setState({ sessions: {} });
    ["cv-1", "cv-2", "cv-3"].forEach((id) => useDocumentEditingStore.getState().cleanupDocument(id));
    setRun("streaming");
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const run = (actions: UiAction[]) => {
    const hook = renderHook(() => useUiActionHandler(SESSION));
    act(() => {
      actions.forEach((action) => hook.result.current.processUiAction(action));
      jest.advanceTimersByTime(60);
    });
    return hook;
  };

  it("records a rewrite of a CV with text as a tracked change, which is not an unsaved change", () => {
    loadCv("cv-1", { summary: "Old summary", experience: [] });

    run([section("cv-1", "summary", "New summary")]);

    expect(useCvSuggestionStore.getState().byCv["cv-1"]).toEqual([
      { path: "summary", before: "Old summary", after: "New summary" },
    ]);
    const state = useDocumentEditingStore.getState().getDocumentState("cv-1");
    expect((state?.current as unknown as { preview_content: { summary: string } }).preview_content.summary).toBe(
      "New summary"
    );
    expect(state?.isDirty).toBe(false);
  });

  it("records nothing for a CV the run made (FOCUS_CV), and the run's end ends the writing", () => {
    loadCv("cv-2", { summary: "Old summary" });

    run([{ id: "focus", type: "FOCUS_CV", payload: { cvId: "cv-2" } }]);
    // Nothing written yet: the run only opened the CV.
    expect(useCvSuggestionStore.getState().wrote["cv-2"]).toBeUndefined();
    run([section("cv-2", "summary", "Tailored summary")]);
    expect(useCvSuggestionStore.getState().byCv["cv-2"]).toBeUndefined();
    expect(useCvSuggestionStore.getState().writing["cv-2"]).toBe(SESSION);
    expect(useCvSuggestionStore.getState().wrote["cv-2"]).toBe(SESSION);

    setRun("closed");
    expect(useCvSuggestionStore.getState().writing["cv-2"]).toBeUndefined();
  });

  it("keeps a CV a run will write until that run has started and ended", () => {
    setRun("idle");
    useCvSuggestionStore.getState().markWriting("cv-2", SESSION);
    renderHook(() => useUiActionHandler(SESSION));
    expect(useCvSuggestionStore.getState().writing["cv-2"]).toBe(SESSION);

    // Another session's run ending leaves it alone.
    setRun("streaming", "other");
    setRun("closed", "other");
    expect(useCvSuggestionStore.getState().writing["cv-2"]).toBe(SESSION);

    setRun("streaming");
    setRun("closed");
    expect(useCvSuggestionStore.getState().writing["cv-2"]).toBeUndefined();
  });

  it("ends the writing when a background chat closes as its run ends", () => {
    useCvSuggestionStore.getState().markWriting("cv-2", SESSION);
    const { unmount } = renderHook(() => useUiActionHandler(SESSION));
    useChatStore.setState({
      sessions: { [SESSION]: { streamState: "closed", messages: [] } } as unknown as ReturnType<
        typeof useChatStore.getState
      >["sessions"],
    });
    unmount();
    expect(useCvSuggestionStore.getState().writing["cv-2"]).toBeUndefined();
  });

  it("moves the CV's version on with Curri's write", () => {
    loadCv("cv-1", { summary: "Old summary" });
    run([section("cv-1", "summary", "New summary", "2026-10-29T12:00:00.000Z")]);
    expect(useDocumentEditingStore.getState().getDocumentState("cv-1")?.serverUpdatedAt).toBe(
      "2026-10-29T12:00:00.000Z"
    );
  });

  it("treats a blank CV's first update as Curri writing it", () => {
    loadCv("cv-3", { about_me: { full_name: "" }, summary: "", experience: [] });

    run([section("cv-3", "summary", "Frontend developer"), section("cv-3", "experience", [{ id: "e1", job_title: "Dev" }])]);

    expect(useCvSuggestionStore.getState().byCv["cv-3"]).toBeUndefined();
    expect(useCvSuggestionStore.getState().writing["cv-3"]).toBe(SESSION);
  });
});
