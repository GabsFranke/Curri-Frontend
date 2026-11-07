"use client";

import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import type { SamplePersonas } from "@/lib/api/templates";

/** SWR key of the personas a template's preview can show (`GET /api/v1/templates/:id/sample-personas`). */
export const samplePersonasKey = (templateId: string) => `/api/v1/templates/${templateId}/sample-personas`;

/**
 * The made-up people whose CVs can fill a template's preview, and the person
 * and sections the template shows by default. The list never changes while the
 * app runs, so it is fetched once per template.
 */
export const useSamplePersonas = (templateId: string | null) => {
  const { data, error } = useSWR<SamplePersonas>(
    templateId ? samplePersonasKey(templateId) : null,
    swrFetcher as (url: string) => Promise<SamplePersonas>,
    { revalidateOnFocus: false, revalidateIfStale: false, revalidateOnReconnect: false }
  );
  return {
    personas: data?.personas ?? null,
    defaultPersona: data?.default_persona ?? null,
    defaultSections: data?.default_section_visibility ?? null,
    error: error ?? null,
  };
};

export default useSamplePersonas;
