/**
 * The best image of a template the browser already has (its first page, else its card),
 * remembered from the lists and the single-template fetch. A template opened from the
 * gallery shows it on the first render, before its own request returns.
 */
const MAX_REMEMBERED = 500;
const images = new Map<string, string>();

interface HasImages {
  id: string;
  thumbnailUrl?: string;
  previewPageUrls?: string[];
}

/** Remembers the image of each template that has one. */
export const rememberTemplateImages = (templates: readonly HasImages[]) => {
  for (const template of templates) {
    const src = template.previewPageUrls?.[0] || template.thumbnailUrl;
    if (!src) continue;
    images.delete(template.id);
    images.set(template.id, src);
  }
  while (images.size > MAX_REMEMBERED) images.delete(images.keys().next().value as string);
};

/** The remembered image of a template, if the browser has seen one. */
export const rememberedTemplateImage = (templateId: string | null | undefined): string | undefined =>
  templateId ? images.get(templateId) : undefined;
