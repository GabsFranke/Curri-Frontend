import { useMemo } from "react";
import useSWR from "swr";
import { Template, TemplateCategory } from "@/types/style.types";
import { swrFetcher } from "@/lib/swrFetchers";

/**
 * Options for filtering templates
 */
interface UseTemplatesOptions {
  categoryId?: string;
  isPublic?: boolean;
  page?: number;
  limit?: number;
  search?: string;
}

/**
 * Hook for fetching templates with filtering and pagination
 */
export const useTemplates = (options: UseTemplatesOptions = {}) => {
  const { categoryId, isPublic, page = 1, limit = 100, search } = options;

  // Build query parameters
  const queryParams = new URLSearchParams();
  queryParams.set("page", page.toString());
  queryParams.set("limit", limit.toString());

  if (categoryId) queryParams.set("categoryId", categoryId);
  if (typeof isPublic === "boolean")
    queryParams.set("isPublic", isPublic.toString());

  const endpoint = `/api/v1/templates?${queryParams.toString()}`;

  const { data, error, isLoading, mutate } = useSWR(endpoint, swrFetcher);

  // Handle the actual API response structure based on PaginatedTemplatesDto schema
  const { templateData, categoriesData, totalCount, currentPage, totalPages } =
    useMemo(() => {
      let templateData: Template[] = [];
      const categoriesData: TemplateCategory[] = [];
      let totalCount = 0;
      let currentPage = 1;
      let totalPages = 1;

      if (data && typeof data === "object") {
        const response = data as {
          data: Template[];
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
          templateData = response as Template[];
          totalCount = templateData.length;
        } else {
          console.warn(
            "useTemplates - Unknown API response structure:",
            Object.keys(response)
          );
        }
      }
      return {
        templateData,
        categoriesData,
        totalCount,
        currentPage,
        totalPages,
      };
    }, [data]);

  // Filter templates by search query locally for better UX
  const filteredTemplates = useMemo(() => {
    if (!templateData || !search) return templateData;

    const query = search.toLowerCase();
    return templateData.filter(
      (template) =>
        template.name.toLowerCase().includes(query) ||
        template.description?.toLowerCase().includes(query) ||
        template.category?.name?.toLowerCase().includes(query)
    );
  }, [templateData, search]);

  // Group templates by category for display
  const templatesByCategory = useMemo(() => {
    const templates = filteredTemplates;
    if (!templates) return {};

    return templates.reduce((acc, template) => {
      const categoryName = template.category?.name || "Uncategorized";
      if (!acc[categoryName]) {
        acc[categoryName] = [];
      }
      acc[categoryName].push(template);
      return acc;
    }, {} as Record<string, Template[]>);
  }, [filteredTemplates]);

  return {
    templates: filteredTemplates,
    templatesByCategory,
    categories: categoriesData,
    total: totalCount,
    page: currentPage,
    totalPages: totalPages,
    isLoading,
    error,
    mutate,
  };
};

/**
 * Hook for fetching template categories only
 */
export const useTemplateCategories = () => {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/v1/template-categories",
    swrFetcher
  );

  return {
    categories: (data as TemplateCategory[]) || [],
    isLoading,
    error,
    mutate,
  };
};
