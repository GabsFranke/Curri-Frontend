import type { TemplateListItem } from "@/types/style.types";

/** The most chips on a card before "+N". */
export const MAX_TAGS = 3;

/** Cards fetched per page of a group or a search (the grid), and per page the preview reads. */
export const PREVIEW_PAGE_SIZE = 24;

/** Pages of a template the preview shows side by side. */
export const PAGES_SHOWN = 2;

/** A template's chips: Photo first when it has a photo spot (`photoLabel`, the site language's word), then its styles, each once (a style can be called Photo too). */
export const templateTags = (template: Pick<TemplateListItem, "has_photo_spot" | "styles">, photoLabel = "Photo"): string[] => [
  ...new Set([...(template.has_photo_spot ? [photoLabel] : []), ...template.styles.map((style) => style.name)]),
];

/** The filters of the View menu: templates with any of these styles, and only those with a photo spot. */
export interface TemplateFilters {
  styleIds: string[];
  photo: boolean;
}

export const NO_FILTERS: TemplateFilters = { styleIds: [], photo: false };

export const filterCount = (filters: TemplateFilters) => filters.styleIds.length + (filters.photo ? 1 : 0);
