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

/** Without data: which persona's CV fills the page, and its sections. Each field left out takes the server's default. */
export interface SampleOptions {
  /** A persona id from `sample-personas`; the template's own when left out. */
  persona?: string;
  /** Sections to show or hide, over the sample's defaults (`default_section_visibility`). */
  section_visibility?: Record<string, boolean>;
  /** The section order, as a CV's; the template's when left out. */
  section_order?: string[];
}

/** A made-up person whose CV can fill a template's preview. */
export interface SamplePersona {
  id: string;
  full_name: string;
  target_job_title: string;
  /** A small portrait (80 by 100) as a data URI; null while the persona has none. */
  avatar: string | null;
}

/** `GET /api/v1/templates/:id/sample-personas`: every persona, and what the template's sample shows by default. */
export interface SamplePersonas {
  default_persona: string;
  /** The sections a sample shows when none are asked for: a new CV's, without Projects (two pages). */
  default_section_visibility: Record<string, boolean>;
  personas: SamplePersona[];
}

/**
 * Render a template with CV data on the server. With no data the server uses
 * a persona's sample CV, as `sample` asks. A template that cannot render
 * answers 422 with `{ message, code: "TEMPLATE_RENDER_FAILED" }`. With a
 * `cvId` the page shows that CV's photo, without one the profile photo.
 * `scenes: false` has the server draw no 3D pictures: the browser draws them.
 */
export const renderTemplate = (
  templateId: string,
  data?: Record<string, unknown>,
  cvId?: string,
  sample?: SampleOptions,
  styleVariables?: StyleVariables,
  scenes?: false
) =>
  axiosInstance.post<{ html: string }>(`/api/v1/templates/${templateId}/render`, {
    ...(data ? { data } : {}),
    ...(cvId ? { cvId } : {}),
    ...(!data && sample ? { sample } : {}),
    ...(styleVariables ? { style_variables: styleVariables } : {}),
    ...(scenes === false ? { scenes: false } : {}),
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
