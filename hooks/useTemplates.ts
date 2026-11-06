import { useMemo } from "react";
import useSWR, { mutate } from "swr";
import { TemplateListItem, TemplateStyle } from "@/types/style.types";
import { swrFetcher } from "@/lib/swrFetchers";
import { rememberTemplateImages } from "@/lib/templateImageMemo";
import type { TemplateSort } from "@/store/templateGalleryStore";

/** Whether an SWR key is a template list (`GET /api/v1/templates?...`), as `useTemplates` builds them. */
export const isTemplateListKey = (key: unknown): boolean =>
  typeof key === "string" && key.startsWith("/api/v1/templates?");

const STYLES_IN_USE_KEY = "/api/v1/templates/styles-in-use";

/** Refreshes every template list (the gallery, the CV Design tab's picker) and the style counts without emptying them first. */
export const revalidateTemplateLists = () => mutate((key) => isTemplateListKey(key) || key === STYLES_IN_USE_KEY);

/**
 * Options for filtering templates
 */
interface UseTemplatesOptions {
  /** `yours`, `everything` (Curri's), or a group's id (`GET /templates/groups`); without it every template. */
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

/** A template group (`GET /templates/groups`): the gallery's rows and filter chips. */
export interface TemplateGroup {
  id: string;
  label: string;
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

/** The template groups, in the order of the filter chips. */
export const useTemplateGroups = () => {
  const { data, error, isLoading } = useSWR("/api/v1/templates/groups", swrFetcher);
  return { groups: Array.isArray(data) ? (data as TemplateGroup[]) : [], isLoading, error };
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
