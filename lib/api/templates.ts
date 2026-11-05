import { axiosInstance } from "./client";
import type { 
  ComposedTemplate, 
  SectionStatus,
  StyleVariables 
} from "@/types/style.types";

// ==================== EXISTING TEMPLATE OPERATIONS ====================

export const fetchTemplates = () => axiosInstance.get("/api/v1/templates");

export const fetchTemplateById = (templateId: string) =>
  axiosInstance.get(`/api/v1/templates/${templateId}`);

/**
 * PATCH a template. `keepalive` sends it as a fetch keepalive request, which
 * completes even when the page unloads (F5, tab closed).
 */
export const updateTemplate = (
  templateId: string,
  data: Record<string, unknown>,
  { keepalive = false }: { keepalive?: boolean } = {}
) =>
  keepalive
    ? // "User-Agent": false stops the fetch adapter adding axios/<version>, which is not CORS safelisted and fails the preflight.
      axiosInstance.patch(`/api/v1/templates/${templateId}`, data, {
        adapter: "fetch",
        fetchOptions: { keepalive: true },
        headers: { "User-Agent": false },
      })
    : axiosInstance.patch(`/api/v1/templates/${templateId}`, data);

export const deleteTemplate = (templateId: string) =>
  axiosInstance.delete(`/api/v1/templates/${templateId}`);

export const createTemplate = (data: Record<string, unknown>) =>
  axiosInstance.post("/api/v1/templates", data);

export const duplicateTemplate = (
  templateId: string,
  data?: { name?: string }
) => axiosInstance.post(`/api/v1/templates/${templateId}/duplicate`, data);

// ==================== LAYOUT OPERATIONS ====================
// Note: These operations are currently agent-only (via tools).
// REST endpoints may be added in the future for direct frontend access.

/**
 * Get the layout HTML for a template
 * @note Currently agent-only operation. Use composeTemplate() for frontend rendering.
 */
export const getLayout = (templateId: string) =>
  axiosInstance.get<{ layout_html: string }>(
    `/api/v1/templates/${templateId}/layout`
  );

/**
 * Set the layout HTML for a template
 * @note Currently agent-only operation.
 */
export const setLayout = (templateId: string, html: string) =>
  axiosInstance.put(`/api/v1/templates/${templateId}/layout`, { html });

/**
 * Delete the layout (reset to default)
 * @note Currently agent-only operation.
 */
export const deleteLayout = (templateId: string) =>
  axiosInstance.delete(`/api/v1/templates/${templateId}/layout`);

// ==================== SECTION OPERATIONS ====================
// Note: These operations are currently agent-only (via tools).
// REST endpoints may be added in the future for direct frontend access.

/**
 * Get HTML content for a specific section
 * @note Currently agent-only operation. Use composeTemplate() for frontend rendering.
 */
export const getSection = (templateId: string, sectionName: string) =>
  axiosInstance.get<{ html: string }>(
    `/api/v1/templates/${templateId}/sections/${sectionName}`
  );

/**
 * Set HTML content for a specific section
 * @note Currently agent-only operation.
 */
export const setSection = (
  templateId: string,
  sectionName: string,
  html: string
) =>
  axiosInstance.put(
    `/api/v1/templates/${templateId}/sections/${sectionName}`,
    { html }
  );

/**
 * Delete a section (clear its content)
 * @note Currently agent-only operation.
 */
export const deleteSection = (templateId: string, sectionName: string) =>
  axiosInstance.delete(
    `/api/v1/templates/${templateId}/sections/${sectionName}`
  );

/**
 * List all sections with their status
 * @note Currently agent-only operation.
 */
export const listSections = (templateId: string) =>
  axiosInstance.get<{ sections: SectionStatus[] }>(
    `/api/v1/templates/${templateId}/sections`
  );

// ==================== CSS OPERATIONS ====================
// Note: These operations are currently agent-only (via tools).
// REST endpoints may be added in the future for direct frontend access.

/**
 * Get global CSS for a template
 * @note Currently agent-only operation. Use composeTemplate() for frontend rendering.
 */
export const getGlobalCss = (templateId: string) =>
  axiosInstance.get<{ css: string }>(
    `/api/v1/templates/${templateId}/css/global`
  );

/**
 * Set global CSS for a template
 * @note Currently agent-only operation.
 */
export const setGlobalCss = (templateId: string, css: string) =>
  axiosInstance.put(`/api/v1/templates/${templateId}/css/global`, { css });

/**
 * Delete global CSS (reset to empty)
 * @note Currently agent-only operation.
 */
export const deleteGlobalCss = (templateId: string) =>
  axiosInstance.delete(`/api/v1/templates/${templateId}/css/global`);

/**
 * Get CSS for a specific section
 * @note Currently agent-only operation. Use composeTemplate() for frontend rendering.
 */
export const getSectionCss = (templateId: string, sectionName: string) =>
  axiosInstance.get<{ css: string }>(
    `/api/v1/templates/${templateId}/css/sections/${sectionName}`
  );

/**
 * Set CSS for a specific section
 * @note Currently agent-only operation.
 */
export const setSectionCss = (
  templateId: string,
  sectionName: string,
  css: string
) =>
  axiosInstance.put(
    `/api/v1/templates/${templateId}/css/sections/${sectionName}`,
    { css }
  );

/**
 * Delete CSS for a specific section
 * @note Currently agent-only operation.
 */
export const deleteSectionCss = (templateId: string, sectionName: string) =>
  axiosInstance.delete(
    `/api/v1/templates/${templateId}/css/sections/${sectionName}`
  );

/**
 * List all sections that have custom CSS
 * @note Currently agent-only operation.
 */
export const listSectionCss = (templateId: string) =>
  axiosInstance.get<{ sections: string[] }>(
    `/api/v1/templates/${templateId}/css/sections`
  );

/**
 * Get style variables for a template
 * @note Currently agent-only operation.
 */
export const getStyleVariables = (templateId: string) =>
  axiosInstance.get<{ variables: StyleVariables }>(
    `/api/v1/templates/${templateId}/style-variables`
  );

/**
 * Set style variables for a template
 * @note Currently agent-only operation.
 */
export const setStyleVariables = (
  templateId: string,
  variables: StyleVariables
) =>
  axiosInstance.put(`/api/v1/templates/${templateId}/style-variables`, {
    variables,
  });

// ==================== RENDERING ====================

/**
 * Render a template with CV data on the server. With no data the server uses
 * its own sample CV. A template that cannot render answers 422 with
 * `{ message, code: "TEMPLATE_RENDER_FAILED" }`. With a `cvId` the page shows
 * that CV's photo, without one the profile photo.
 */
export const renderTemplate = (
  templateId: string,
  data?: Record<string, unknown>,
  cvId?: string
) =>
  axiosInstance.post<{ html: string }>(`/api/v1/templates/${templateId}/render`, {
    ...(data ? { data } : {}),
    ...(cvId ? { cvId } : {}),
  });

// ==================== COMPOSITION ====================

/**
 * Compose a template (combine layout + sections + CSS into final template)
 * This is the primary method for frontend to get the complete rendered template.
 */
export const composeTemplate = (templateId: string) =>
  axiosInstance.get<ComposedTemplate>(
    `/api/v1/templates/${templateId}/compose`
  );
