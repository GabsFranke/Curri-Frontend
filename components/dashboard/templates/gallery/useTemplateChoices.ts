import { useState } from "react";
import { useTemplateData } from "@/hooks/useTemplateData";
import { useTemplates } from "@/hooks/useTemplates";
import type { Template, TemplateListItem } from "@/types/style.types";

/** A template a picker offers: a list item, or the whole template of one fetched by its id. */
export type TemplateChoice = TemplateListItem | Template;

/**
 * What a picker shows: the first `count` templates of the list. A chosen
 * template that is not among them (Browse all can choose any) is fetched by
 * its id and shown first, and stays first while the choice moves within the
 * row, so the tiles do not shuffle under the pointer.
 */
export function useTemplateChoices(chosenId: string | null | undefined, count: number, enabled = true) {
  const { templates, isLoading, error, mutate } = useTemplates({ limit: count }, enabled);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  // Adjusted while rendering, React's pattern for state that follows its inputs.
  if (enabled && chosenId && chosenId !== pinnedId && !isLoading && !templates.some((template) => template.id === chosenId)) {
    setPinnedId(chosenId);
  }
  const { template: fetched, error: pinnedError } = useTemplateData(pinnedId);
  const pinned: TemplateChoice | undefined = fetched && fetched.id === pinnedId ? fetched : undefined;
  const choices: TemplateChoice[] = pinned
    ? [pinned, ...templates.filter((template) => template.id !== pinned.id)].slice(0, count)
    : templates;
  // The chosen template cannot be read (an old link, or another user's private one): the caller drops the choice.
  const chosenFailed = Boolean(pinnedError) && !fetched && pinnedId !== null && pinnedId === chosenId;
  return { choices, isLoading, error, mutate, chosenFailed };
}
