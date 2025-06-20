import {
  ExperienceItem,
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
} from "@/store/profileSlices/types";
import dayjs from "dayjs";

/**
 * Maps form data (which might use Dayjs objects for dates) to a CreateExperienceItemDto.
 * Ensures that dates are converted to ISO strings as expected by the backend.
 * Provides default values for fields like display_order and highlights if not present.
 */
export const mapToCreateExperienceDto = (
  formData: ExperienceItem, // Assuming formData from the form is shaped like ExperienceItem
  currentLength: number // Used for default display_order
): CreateExperienceItemDto => {
  return {
    job_title: formData.job_title,
    company_name: formData.company_name,
    location: formData.location || null,
    // Ensure startDate is a string; if it's from a Dayjs object, convert it.
    // If it's already a string (e.g. from initial data that wasn't touched), use it.
    // If it's null/undefined from the form, provide a default or handle as per backend requirements.
    startDate: formData.startDate
      ? dayjs(formData.startDate).isValid()
        ? dayjs(formData.startDate).toISOString()
        : formData.startDate // Already a string or invalid
      : new Date().toISOString(), // Default if not provided
    // Ensure endDate is a string or null
    endDate: formData.endDate
      ? dayjs(formData.endDate).isValid()
        ? dayjs(formData.endDate).toISOString()
        : formData.endDate // Already a string or invalid
      : null,
    description: formData.description, // formData.description is already required string
    display_order: formData.display_order || currentLength + 1,
    metadata: formData.metadata || null,
    highlights: (formData.highlights as string[] | null) || null, // Ensure it's string[] or null
  };
};

/**
 * Maps form data (which might use Dayjs objects for dates) to an UpdateExperienceItemDto.
 * Ensures that dates are converted to ISO strings if they are Dayjs objects.
 * Omits the 'id' field as it's typically part of the URL path for updates.
 * All fields are optional for partial updates.
 */
export const mapToUpdateExperienceDto = (
  formData: Partial<ExperienceItem> // Form data can be partial for updates
): UpdateExperienceItemDto => {
  if (!formData.id) {
    throw new Error("Cannot map to UpdateExperienceItemDto without an id.");
  }
  const dto: UpdateExperienceItemDto = { id: formData.id };

  if (formData.job_title !== undefined) dto.job_title = formData.job_title;
  if (formData.company_name !== undefined)
    dto.company_name = formData.company_name;
  if (formData.location !== undefined) dto.location = formData.location || null;

  if (formData.startDate !== undefined) {
    dto.startDate = formData.startDate
      ? dayjs(formData.startDate).isValid()
        ? dayjs(formData.startDate).toISOString()
        : (formData.startDate as string) // Assume it's already a string if not Dayjs
      : null;
  }
  if (formData.endDate !== undefined) {
    dto.endDate = formData.endDate
      ? dayjs(formData.endDate).isValid()
        ? dayjs(formData.endDate).toISOString()
        : (formData.endDate as string) // Assume it's already a string if not Dayjs
      : null;
  }

  if (formData.description !== undefined)
    dto.description = formData.description;
  if (formData.display_order !== undefined)
    dto.display_order = formData.display_order;
  if (formData.metadata !== undefined) dto.metadata = formData.metadata || null;
  if (formData.highlights !== undefined) {
    dto.highlights = (formData.highlights as string[] | null) || null;
  }

  // The 'id' field is intentionally omitted from the DTO body for updates.
  // delete dto.id; // Not needed as we are constructing DTO selectively

  return dto;
};
