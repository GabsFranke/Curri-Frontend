/**
 * Context gathering types for inter-agent messaging UI
 */

export interface ContextMetadata {
  type: 'context_gathering';
  agent: string;
  category: string;
  item_label: string;
  item_id: string;
  raw_data: Record<string, unknown>;
}

export interface ContextItem {
  id: string;
  agent: string;
  category: string;
  itemLabel: string;
  messageType: string;
  rawData: Record<string, unknown>;
  timestamp: number;
}

export interface ContextGroup {
  category: string;
  agent: string;
  items: ContextItem[];
  expanded: boolean;
}

/**
 * Extracted facts data structure
 */
export interface ExtractedFactsData {
  section_type: string;
  items: Array<{
    canonical_id?: string;
    facts: Array<{
      category: string;
      items?: string[];
      structured_items?: Array<{ key: string; value: string }>;
    }>;
  }>;
}

/**
 * Tailored profile data structure (profile enhancements)
 */
export interface TailoredProfileData {
  section_type: string;
  items: Array<{
    canonical_id?: string;
    enhanced_description?: string;
    highlights?: string[];
    enhancement_notes?: string;
  }>;
}

/**
 * Gathered information data structure
 */
export interface GatheredInformationData {
  section_type: string;
  gathered_data: Array<{
    raw_text: string;
    context?: string;
  }>;
}

/**
 * Job analysis data structure
 */
export interface JobAnalysisData {
  job_title: string;
  company?: string;
  skills: Array<{
    name: string;
    importance: 'required' | 'preferred' | 'implicit';
    context?: string;
  }>;
  technologies: string[];
  keywords: Array<{
    primary: string;
    variations?: string[];
    priority: 'high' | 'medium' | 'low';
  }>;
  tailoring_strategy: {
    emphasis_areas: string[];
    content_angles: string[];
    section_guidance?: {
      should_include_if_available?: string[];
      should_emphasize?: string[];
      can_minimize?: string[];
    };
  };
  experience_level?: {
    years?: string;
    seniority?: string;
  };
  key_responsibilities?: string[];
  additional_notes?: string;
}

/**
 * Design specification data structure
 */
export interface DesignSpecData {
  design_specification: string;
}

/**
 * Tailored content data structure (CV-specific content)
 */
export interface TailoredContentData {
  cv_title: string;
  target_role: string;
  job_description_reference?: string;
  sections: Array<{
    section_key: string;
    item_index?: number;
    content: Record<string, unknown>;
  }>;
  section_metadata?: Array<{
    section: string;
    title: string;
  }>;
  tailoring_notes?: string;
}
