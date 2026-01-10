/**
 * Type guards for context gathering data structures
 * These ensure runtime type safety when casting unknown data
 */

import {
  DesignSpecData,
  ExtractedFactsData,
  GatheredInformationData,
  JobAnalysisData,
  TailoredContentData,
  TailoredProfileData,
} from '@/types/context-gathering.types';

export function isDesignSpecData(data: unknown): data is DesignSpecData {
  return (
    typeof data === 'object' &&
    data !== null &&
    'design_specification' in data &&
    typeof (data as DesignSpecData).design_specification === 'string'
  );
}

export function isExtractedFactsData(data: unknown): data is ExtractedFactsData {
  if (typeof data !== 'object' || data === null) return false;
  
  const candidate = data as ExtractedFactsData;
  
  return (
    typeof candidate.section_type === 'string' &&
    Array.isArray(candidate.items) &&
    candidate.items.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        Array.isArray(item.facts) &&
        item.facts.every(
          (fact) =>
            typeof fact === 'object' &&
            fact !== null &&
            typeof fact.category === 'string'
        )
    )
  );
}

export function isGatheredInformationData(data: unknown): data is GatheredInformationData {
  if (typeof data !== 'object' || data === null) return false;
  
  const candidate = data as GatheredInformationData;
  
  return (
    typeof candidate.section_type === 'string' &&
    Array.isArray(candidate.gathered_data) &&
    candidate.gathered_data.every(
      (entry) =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof entry.raw_text === 'string'
    )
  );
}

export function isJobAnalysisData(data: unknown): data is JobAnalysisData {
  if (typeof data !== 'object' || data === null) return false;
  
  const candidate = data as JobAnalysisData;
  
  return (
    typeof candidate.job_title === 'string' &&
    Array.isArray(candidate.skills) &&
    Array.isArray(candidate.technologies) &&
    typeof candidate.tailoring_strategy === 'object' &&
    candidate.tailoring_strategy !== null
  );
}

export function isTailoredContentData(data: unknown): data is TailoredContentData {
  if (typeof data !== 'object' || data === null) return false;
  
  const candidate = data as TailoredContentData;
  
  return (
    typeof candidate.cv_title === 'string' &&
    typeof candidate.target_role === 'string' &&
    Array.isArray(candidate.sections) &&
    candidate.sections.every(
      (section) =>
        typeof section === 'object' &&
        section !== null &&
        typeof section.section_key === 'string' &&
        typeof section.content === 'object'
    )
  );
}

export function isTailoredProfileData(data: unknown): data is TailoredProfileData {
  if (typeof data !== 'object' || data === null) return false;
  
  const candidate = data as TailoredProfileData;
  
  return (
    typeof candidate.section_type === 'string' &&
    Array.isArray(candidate.items) &&
    candidate.items.every(
      (item) =>
        typeof item === 'object' &&
        item !== null
    )
  );
}
