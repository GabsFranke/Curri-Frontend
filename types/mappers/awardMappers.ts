import {
  AwardItem as FrontendAwardItem,
  CreateAwardDto as FrontendCreateAwardDto,
  UpdateAwardDto as FrontendUpdateAwardDto,
} from "@/store/profileSlices/types";
import { validateRequired } from "@/lib/validation/requiredFields";
// Assuming backend DTOs are similar or we define them here if not already available globally
// For this example, let's assume a BackendAwardDto that matches the backend structure seen in validation
// (id, title, awarder, date: Date | null, description, display_order, metadata, highlights, createdAt, updatedAt)

// This DTO would come from backend, e.g. from a swagger codegen or manual definition
// For now, we'll define a simplified version based on what we know.
export interface BackendAwardDto {
  id: string;
  title: string;
  awarder?: string | null;
  date?: Date | string | null; // Backend might send string initially, service converts to Date
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
  created_at: Date | string; // Backend might send string
  updated_at: Date | string; // Backend might send string
}

// Corresponds to backend's CreateAwardItemDto
export interface BackendCreateAwardDto {
  title: string;
  awarder?: string | null;
  date?: string | null; // Expects ISO string
  description?: string | null;
  display_order?: number; // Optional, backend service handles if not present
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

// Corresponds to backend's UpdateAwardItemDto
export interface BackendUpdateAwardDto {
  title?: string;
  awarder?: string | null;
  date?: string | null; // Expects ISO string
  description?: string | null;
  display_order?: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

/**
 * Maps a backend award DTO to a frontend AwardItem.
 * Key transformation: Converts Date object to ISO string for dates.
 */
export const mapBackendAwardToFrontend = (
  backendAward: BackendAwardDto
): FrontendAwardItem => {
  return {
    id: backendAward.id,
    title: backendAward.title,
    awarder: backendAward.awarder || null,
    date: backendAward.date
      ? typeof backendAward.date === "string"
        ? backendAward.date.substring(0, 10)
        : new Date(backendAward.date).toISOString().substring(0, 10)
      : null,
    description: backendAward.description || null,
    display_order: backendAward.display_order,
    metadata: backendAward.metadata || null,
    highlights: backendAward.highlights || null,
    // Frontend AwardItem doesn't typically store createdAt/updatedAt directly unless needed for display
  };
};

/**
 * Maps a list of backend award DTOs to frontend AwardItems.
 */
export const mapBackendAwardsListToFrontend = (
  backendAwards: BackendAwardDto[]
): FrontendAwardItem[] => {
  return backendAwards.map(mapBackendAwardToFrontend);
};

/**
 * Maps frontend CreateAwardDto to the structure expected by the backend.
 * Ensures date is a string if present.
 */
export const mapFrontendCreateToBackend = (
  frontendDto: FrontendCreateAwardDto
): BackendCreateAwardDto => {
  // Validate required fields before mapping
  validateRequired(frontendDto, {
    title: true,
    awarder: false,
    date: false,
    description: false,
    metadata: false,
    highlights: false,
  });

  return {
    ...frontendDto,
    date: frontendDto.date || undefined, // Ensure null becomes undefined if backend expects optional string
  };
};

/**
 * Maps frontend UpdateAwardDto to the structure expected by the backend.
 * Ensures date is a string if present.
 */
export const mapFrontendUpdateToBackend = (
  frontendDto: FrontendUpdateAwardDto
): BackendUpdateAwardDto => {
  // Validate required fields that are being updated
  const validationRules: Record<string, boolean> = {};
  Object.keys(frontendDto).forEach(key => {
    validationRules[key] = key === 'title';
  });
  validateRequired(frontendDto, validationRules);

  return {
    ...frontendDto,
    date: frontendDto.date || undefined, // Ensure null becomes undefined if backend expects optional string
  };
};
