import { useMemo } from "react";
import useSWR, { mutate } from "swr";
import { TemplateListItem, TemplateStyle } from "@/types/style.types";
import { swrFetcher } from "@/lib/swrFetchers";
import { rememberTemplateImages } from "@/lib/templateImageMemo";
import type { TemplateSort } from "@/store/templateGalleryStore";

/** Whether an SWR key is a template list (`GET /api/v1/templates?...`) or a batch of gallery rows (`.../templates/rows?...`), as `useTemplates` and `useTemplateRows` build them. */
export const isTemplateListKey = (key: unknown): boolean =>
  typeof key === "string" && (key.startsWith("/api/v1/templates?") || key.startsWith("/api/v1/templates/rows?"));

const STYLES_IN_USE_KEY = "/api/v1/templates/styles-in-use";

/** Refreshes every template list (the gallery, the CV Design tab's picker) and the style counts without emptying them first. */
export const revalidateTemplateLists = () => mutate((key) => isTemplateListKey(key) || key === STYLES_IN_USE_KEY);

/**
 * Options for filtering templates
 */
interface UseTemplatesOptions {
  /** `yours`, `everything` (Curri's), `with-photo`, `without-photo` (public ones), or a style id (public templates with that style); without it every template. */
  group?: string;
  /** Searches the names and descriptions of Curri's templates and the user's. */
  q?: string;
  /** Templates with any of these styles. */
  styleIds?: string[];
  /** Only templates with a photo spot. */
  photo?: boolean;
  /** The order; the server's default is newest first. */
  sort?: TemplateSort;
  isPublic?: boolean;
  page?: number;
  limit?: number;
  search?: string;
}

/** A style on the templates the user can see (`GET /templates/styles-in-use`), with how many templates have it. */
export interface TemplateStyleInUse {
  id: string;
  name: string;
  count: number;
}

/**
 * Hook for fetching one page of templates (`TemplateListItem`s, without styles
 * or HTML). Each page is a normal SWR key, so `revalidateTemplateLists`
 * refreshes them all.
 */
export const useTemplates = (
  options: UseTemplatesOptions = {},
  enabled = true
) => {
  const { group, q, styleIds, photo, sort, isPublic, page = 1, limit = 100, search } = options;

  // Build query parameters
  const queryParams = new URLSearchParams();
  queryParams.set("page", page.toString());
  queryParams.set("limit", limit.toString());

  if (group) queryParams.set("group", group);
  const query = q?.trim();
  if (query) queryParams.set("q", query);

  if (styleIds && styleIds.length > 0) {
    styleIds.forEach((id) => queryParams.append("styleId", id));
  }
  if (photo) queryParams.set("photo", "true");
  if (sort) queryParams.set("sort", sort);
  if (typeof isPublic === "boolean")
    queryParams.set("isPublic", isPublic.toString());

  const endpoint = `/api/v1/templates?${queryParams.toString()}`;

  const { data, error, isLoading, mutate } = useSWR(
    enabled ? endpoint : null,
    swrFetcher
  );

  // Handle the actual API response structure based on PaginatedTemplatesDto schema
  const { templateData, stylesData, totalCount, currentPage, totalPages } =
    useMemo(() => {
      if (!enabled || !data) {
        return {
          templateData: [],
          stylesData: [],
          totalCount: 0,
          currentPage: 1,
          totalPages: 1,
        };
      }

      let templateData: TemplateListItem[] = [];
      const stylesData: TemplateStyle[] = [];
      let totalCount = 0;
      let currentPage = 1;
      let totalPages = 1;

      if (typeof data === "object") {
        const response = data as {
          data: TemplateListItem[];
          total: number;
          page: number;
          totalPages: number;
        };

        if (response.data && Array.isArray(response.data)) {
          templateData = response.data;
          totalCount = response.total || 0;
          currentPage = response.page || 1;
          totalPages = response.totalPages || 1;
        } else if (Array.isArray(response)) {
          templateData = response as TemplateListItem[];
          totalCount = templateData.length;
        } else {
          console.warn(
            "useTemplates - Unknown API response structure:",
            Object.keys(response)
          );
        }
      }
      rememberTemplateImages(templateData);
      return {
        templateData,
        stylesData,
        totalCount,
        currentPage,
        totalPages,
      };
    }, [data, enabled]);

  // Filter templates by search query locally for better UX
  const filteredTemplates = useMemo(() => {
    if (!templateData || !search) return templateData;

    const query = search.toLowerCase();
    return templateData.filter(
      (template) =>
        template.name.toLowerCase().includes(query) ||
        template.description?.toLowerCase().includes(query) ||
        template.styles?.some((style) =>
          style.name.toLowerCase().includes(query)
        )
    );
  }, [templateData, search]);

  // Group templates by style for display
  const templatesByStyle = useMemo(() => {
    const templates = filteredTemplates;
    if (!templates) return {};

    return templates.reduce((acc, template) => {
      template.styles?.forEach((style) => {
        const styleName = style.name || "Uncategorized";
        if (!acc[styleName]) {
          acc[styleName] = [];
        }
        acc[styleName].push(template);
      });
      return acc;
    }, {} as Record<string, TemplateListItem[]>);
  }, [filteredTemplates]);

  return {
    templates: filteredTemplates,
    templatesByStyle,
    styles: stylesData,
    total: totalCount,
    page: currentPage,
    totalPages: totalPages,
    isLoading,
    error,
    mutate,
  };
};

interface UseTemplateRowsOptions {
  /** `style`: a row per style, most used first. `photo`: With photo, then Without photo. */
  by: "style" | "photo";
  /** The first row of the batch. */
  offset: number;
  /** Rows in the batch. */
  rows: number;
  /** Cards each row carries. */
  cards: number;
  sort?: TemplateSort;
  /** Count only templates with a photo spot. */
  photo?: boolean;
  /** Only these styles (a row each, or the templates that count). */
  styleIds?: string[];
}

/** A row of `GET /templates/rows`: the group it is the first cards of, its name, its total and the cards. */
export interface TemplateRowData {
  group: string;
  label: string;
  total: number;
  templates: TemplateListItem[];
}

interface TemplateRowsResponse {
  rows: { group: string; label: string; total: number; templateIds: string[] }[];
  templates: TemplateListItem[];
  totalRows: number;
  nextOffset: number | null;
}

/**
 * One batch of the gallery's rows (`GET /templates/rows`), public templates
 * only, each row's cards resolved against the batch's templates (a template
 * in two rows is sent once). One SWR key per batch, so `revalidateTemplateLists`
 * refreshes them with the lists.
 */
export const useTemplateRows = (options: UseTemplateRowsOptions, enabled = true) => {
  const { by, offset, rows: rowCount, cards, sort, photo, styleIds } = options;
  const queryParams = new URLSearchParams();
  queryParams.set("by", by);
  queryParams.set("offset", offset.toString());
  queryParams.set("rows", rowCount.toString());
  queryParams.set("cards", cards.toString());
  if (sort) queryParams.set("sort", sort);
  if (photo) queryParams.set("photo", "true");
  styleIds?.forEach((id) => queryParams.append("styleId", id));

  const { data, error, isLoading, mutate } = useSWR(enabled ? `/api/v1/templates/rows?${queryParams.toString()}` : null, swrFetcher);

  const batch = useMemo(() => {
    const response = data as TemplateRowsResponse | undefined;
    if (!enabled || !response || !Array.isArray(response.rows)) return { rows: [] as TemplateRowData[], totalRows: 0, nextOffset: null };
    const byId = new Map((response.templates ?? []).map((template) => [template.id, template]));
    rememberTemplateImages(response.templates ?? []);
    return {
      rows: response.rows.map((row) => ({
        group: row.group,
        label: row.label,
        total: row.total,
        templates: row.templateIds.flatMap((id) => byId.get(id) ?? []),
      })),
      totalRows: response.totalRows ?? response.rows.length,
      nextOffset: response.nextOffset ?? null,
    };
  }, [data, enabled]);

  return { ...batch, isLoading, error, mutate };
};

/** The styles on the templates the user can see, most used first: the choices of the gallery's style filter. */
export const useTemplateStylesInUse = () => {
  const { data, error, isLoading } = useSWR(STYLES_IN_USE_KEY, swrFetcher);
  return { styles: Array.isArray(data) ? (data as TemplateStyleInUse[]) : [], isLoading, error };
};

/**
 * Hook for fetching template styles only
 */
export const useTemplateStyles = () => {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/v1/template-styles",
    swrFetcher
  );

  return {
    styles: (data as TemplateStyle[]) || [],
    isLoading,
    error,
    mutate,
  };
};
