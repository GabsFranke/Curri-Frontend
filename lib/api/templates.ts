import { axiosInstance } from "./client";
import type { StyleVariables } from "@/types/style.types";

// ==================== TEMPLATE OPERATIONS ====================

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

// ==================== RENDERING ====================

/** Without data: which persona's CV fills the page, and its sections. Each field left out takes the server's default. */
export interface SampleOptions {
  /** A persona id from `sample-personas`; the template's own when left out. */
  persona?: string;
  /** Sections to show or hide, over the sample's defaults (`default_section_visibility`). */
  section_visibility?: Record<string, boolean>;
  /** The section order, as a CV's; the template's when left out. */
  section_order?: string[];
  /** The language the sample CV is written and printed in (its dates and section titles); English when left out. */
  locale?: string;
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
