import { ExperienceItem } from "@/store/profileSlices/types";
import dayjs from "dayjs";
import {
  CreateExperienceItemSchema,
  UpdateExperienceItemSchema,
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
} from "@/lib/validation/schemas/experienceSchema";

/**
 * Maps form data (which might use Dayjs objects for dates) to a CreateExperienceItemDto.
 * Ensures that dates are converted to ISO strings as expected by the backend.
 * Provides default values for fields like display_order and highlights if not present.
 */
export const mapToCreateExperienceDto = (
  formData: ExperienceItem, // Assuming formData from the form is shaped like ExperienceItem
  currentLength: number // Used for default display_order
): CreateExperienceItemDto => {
  // Validate and parse the formData using Zod schema
  const validatedFormData = CreateExperienceItemSchema.parse(formData);

  return {
    job_title: validatedFormData.job_title,
    company_name: validatedFormData.company_name,
    location: validatedFormData.location || null,
    // Ensure start_date is a string; if it's from a Dayjs object, convert it.
    // If it's already a string (e.g. from initial data that wasn't touched), use it.
    // If it's null/undefined from the form, provide a default or handle as per backend requirements.
    start_date: validatedFormData.start_date
      ? dayjs(validatedFormData.start_date).isValid()
        ? dayjs(validatedFormData.start_date).toISOString()
        : validatedFormData.start_date // Already a string or invalid
      : new Date().toISOString(), // Default if not provided
    // Ensure end_date is a string or null
    end_date: validatedFormData.end_date
      ? dayjs(validatedFormData.end_date).isValid()
        ? dayjs(validatedFormData.end_date).toISOString()
        : validatedFormData.end_date // Already a string or invalid
      : null,
    description: validatedFormData.description, // validatedFormData.description is already required string
    display_order: validatedFormData.display_order || currentLength + 1,
    metadata: validatedFormData.metadata || null,
    highlights: (validatedFormData.highlights as string[] | null) || null, // Ensure it's string[] or null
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

  // Validate and parse the formData using Zod schema
  const validatedFormData = UpdateExperienceItemSchema.parse(formData);

  const dto: UpdateExperienceItemDto = { id: validatedFormData.id };

  if (validatedFormData.job_title !== undefined)
    dto.job_title = validatedFormData.job_title;
  if (validatedFormData.company_name !== undefined)
    dto.company_name = validatedFormData.company_name;
  if (validatedFormData.location !== undefined)
    dto.location = validatedFormData.location || null;

  if (validatedFormData.start_date !== undefined) {
    dto.start_date = validatedFormData.start_date
      ? dayjs(validatedFormData.start_date).isValid()
        ? dayjs(validatedFormData.start_date).toISOString()
        : (validatedFormData.start_date as string) // Assume it's already a string if not Dayjs
      : null;
  }
  if (validatedFormData.end_date !== undefined) {
    dto.end_date = validatedFormData.end_date
      ? dayjs(validatedFormData.end_date).isValid()
        ? dayjs(validatedFormData.end_date).toISOString()
        : (validatedFormData.end_date as string) // Assume it's already a string if not Dayjs
      : null;
  }

  if (validatedFormData.description !== undefined)
    dto.description = validatedFormData.description;
  if (validatedFormData.display_order !== undefined)
    dto.display_order = validatedFormData.display_order;
  if (validatedFormData.metadata !== undefined)
    dto.metadata = validatedFormData.metadata || null;
  if (validatedFormData.highlights !== undefined) {
    dto.highlights = (validatedFormData.highlights as string[] | null) || null;
  }

  // The 'id' field is intentionally omitted from the DTO body for updates.
  // delete dto.id; // Not needed as we are constructing DTO selectively

  return dto;
};
