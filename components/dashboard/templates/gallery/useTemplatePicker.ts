import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { useTemplateData } from "@/hooks/useTemplateData";
import { useMostUsedTemplates, useTemplatePages } from "@/hooks/useTemplates";
import type { Template, TemplateListItem } from "@/types/style.types";

/** A template a picker offers: a list item, or the whole template of one fetched by its id. */
export type TemplateChoice = TemplateListItem | Template;

/** Templates in "Your most used". */
const MOST_USED_COUNT = 6;
/** Templates in a page of "More templates" and of a search. */
const PAGE_SIZE = 24;
/** How long typing pauses before the search is sent. */
const SEARCH_DELAY = 300;

/**
 * What a template picker shows: with no search, "Your most used" and then
 * "More templates" (the user's and the public ones, newest first, a page at a
 * time, without the most used); with a search, only the templates it finds.
 * A chosen template that is on no loaded page (Browse all can choose any) is
 * fetched by its id and shown first, and stays first while the choice moves
 * within the list, so the tiles do not shuffle under the pointer.
 *
 * `isLoading` holds until the most used and the first page have both
 * arrived, so a default taken from `defaultId` never jumps from one template
 * to another. It stays false after that, whatever the search loads.
 */
export function useTemplatePicker(chosenId: string | null | undefined, enabled = true) {
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSent(query.trim()), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [query]);
  // An emptied field shows the sections at once, without waiting out the delay.
  const search = query.trim() === "" ? "" : sent;
  const searching = search !== "";

  const mostUsedRequest = useMostUsedTemplates(MOST_USED_COUNT, enabled);
  const pages = useTemplatePages({ q: search, limit: PAGE_SIZE }, enabled);

  const [ready, setReady] = useState(false);
  // Adjusted while rendering, React's pattern for state that follows its inputs.
  if (!ready && !mostUsedRequest.isLoading && !pages.isLoading) setReady(true);

  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const loaded = (id: string) =>
    mostUsedRequest.templates.some((template) => template.id === id) || pages.templates.some((template) => template.id === id);
  if (enabled && ready && !searching && !pages.isLoading && chosenId && chosenId !== pinnedId && !loaded(chosenId)) {
    setPinnedId(chosenId);
  }
  const { template: fetched, error: pinnedError } = useTemplateData(pinnedId, useLocale());
  const pinned: TemplateChoice | undefined = !searching && fetched && fetched.id === pinnedId ? fetched : undefined;
  // The chosen template cannot be read (an old link, or another user's private one): the caller drops the choice.
  const chosenFailed = Boolean(pinnedError) && !fetched && pinnedId !== null && pinnedId === chosenId;

  const lead: TemplateChoice[] = pinned ? [pinned] : [];
  // A failed request leaves the section empty: the picker is only the list then.
  const mostUsed = searching ? [] : mostUsedRequest.templates.filter((template) => template.id !== pinned?.id);
  const shown = new Set([pinned?.id, ...mostUsed.map((template) => template.id)]);
  const more = pages.templates.filter((template) => !shown.has(template.id));
  const templates: TemplateChoice[] = [...lead, ...mostUsed, ...more];

  const cvCounts: Record<string, number> = {};
  for (const template of mostUsed) cvCounts[template.id] = template.cv_count ?? 0;

  // The tile a picker starts on while the user has chosen none: the first of the list as it is without a search.
  const [firstId, setFirstId] = useState<string | null>(null);
  if (!searching && templates[0] && templates[0].id !== firstId) setFirstId(templates[0].id);

  const failedFirst = Boolean(pages.error) && pages.templates.length === 0;
  const { mutate: refreshMostUsed } = mostUsedRequest;

  return {
    query,
    setQuery,
    /** The text the server was asked for, trimmed; "" while the sections show. */
    search,
    /** The tiles in order: the chosen template pinned first, "Your most used", "More templates"; or the search's. */
    templates,
    lead,
    mostUsed,
    more,
    /** Whether the two sections have headings: not in a search, and only while the user has most used templates. */
    sections: !searching && mostUsed.length > 0,
    /** How many CVs use each template of "Your most used". */
    cvCounts,
    /** The most used and the first page have not both arrived yet. */
    isLoading: !ready,
    /** The page of the current list in view (the first, or the next) is on its way. */
    loadingPage: pages.isLoading || pages.loadingMore,
    /** The first page could not be loaded and nothing is shown: the picker cannot work. */
    error: !searching && failedFirst ? pages.error : undefined,
    /** A page of the list failed: show Retry in the list. */
    pageFailed: Boolean(pages.error),
    hasMore: pages.hasMore,
    loadMore: pages.loadMore,
    retry: pages.retry,
    /** Loads the lists again. */
    mutate: () => {
      pages.retry();
      void refreshMostUsed();
    },
    chosenFailed,
    /** The first tile of the list without a search: what a picker with no choice yet starts on. */
    defaultId: firstId,
  };
}
