/**
 * Stand-ins for the two hooks the template pickers read (`useTemplatePages`,
 * `useMostUsedTemplates`), for tests of the pickers and the places that hold
 * them. A test file mocks the hooks module with
 * `jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("<this file>").pickerHooksMock() }))`
 * and sets `pickerState` in `beforeEach` (after `resetPickerState()`).
 */
import type { TemplateListItem } from "@/types/style.types";

/** A template as a test writes it: the list item's fields, and any other the test needs. */
type Item = Partial<TemplateListItem> & { id: string; name: string; [key: string]: unknown };

interface PickerState {
  /** The first pages: what the list shows without a search. */
  pages: Item[];
  /** What a search returns, by the text sent as `q`; a search not listed finds nothing. */
  searches: Record<string, Item[]>;
  pagesLoading: boolean;
  loadingMore: boolean;
  pagesError: unknown;
  hasMore: boolean;
  mostUsed: Item[];
  mostUsedLoading: boolean;
  mostUsedError: unknown;
  /** The options of every `useTemplatePages` call, in order. */
  pageCalls: Array<{ q?: string; limit?: number }>;
  loadMore: jest.Mock;
  retry: jest.Mock;
  refreshMostUsed: jest.Mock;
}

export const pickerState: PickerState = {
  pages: [],
  searches: {},
  pagesLoading: false,
  loadingMore: false,
  pagesError: undefined,
  hasMore: false,
  mostUsed: [],
  mostUsedLoading: false,
  mostUsedError: undefined,
  pageCalls: [],
  loadMore: jest.fn(),
  retry: jest.fn(),
  refreshMostUsed: jest.fn(),
};

export const resetPickerState = () => {
  Object.assign(pickerState, {
    pages: [],
    searches: {},
    pagesLoading: false,
    loadingMore: false,
    pagesError: undefined,
    hasMore: false,
    mostUsed: [],
    mostUsedLoading: false,
    mostUsedError: undefined,
    pageCalls: [],
  });
  pickerState.loadMore.mockReset();
  pickerState.retry.mockReset();
  pickerState.refreshMostUsed.mockReset();
};

/** What `jest.mock("@/hooks/useTemplates", ...)` spreads in for the two hooks. */
export const pickerHooksMock = () => ({
  useTemplatePages: (options: { q?: string; limit?: number } = {}, enabled = true) => {
    pickerState.pageCalls.push(options);
    const templates = !enabled ? [] : options.q ? (pickerState.searches[options.q] ?? []) : pickerState.pages;
    return {
      templates,
      isLoading: enabled && pickerState.pagesLoading,
      loadingMore: pickerState.loadingMore,
      error: pickerState.pagesError,
      hasMore: enabled && pickerState.hasMore,
      loadMore: pickerState.loadMore,
      retry: pickerState.retry,
    };
  },
  useMostUsedTemplates: (_limit: number, enabled = true) => ({
    templates: enabled ? pickerState.mostUsed : [],
    isLoading: enabled && pickerState.mostUsedLoading,
    error: pickerState.mostUsedError,
    mutate: pickerState.refreshMostUsed,
  }),
  revalidateTemplateLists: jest.fn(),
});
