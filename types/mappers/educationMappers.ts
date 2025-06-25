import { EducationItem } from "@/store/profileSlices/types";
import dayjs from "dayjs";
import {
  CreateEducationItemSchema,
  UpdateEducationItemSchema,
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/lib/validation/schemas/educationSchema";

/**
 * Maps form data (which might use Dayjs objects for dates) to a CreateEducationItemDto.
 * Ensures that dates are converted to ISO strings as expected by the backend.
 * Provides default values for fields like display_order and highlights if not present.
 */
export const mapToCreateEducationDto = (
  formData: EducationItem, // Assuming formData from the form is shaped like EducationItem
  currentLength: number // Used for default display_order
): CreateEducationItemDto => {
  // Validate and parse the formData using Zod schema
  const validatedFormData = CreateEducationItemSchema.parse(formData);

  return {
    institution_name: validatedFormData.institution_name,
    degree_name: validatedFormData.degree_name || null,
    field_of_study: validatedFormData.field_of_study || null,
    start_date: validatedFormData.start_date
      ? dayjs(validatedFormData.start_date).isValid()
        ? dayjs(validatedFormData.start_date).toISOString()
        : validatedFormData.start_date // Already a string or invalid
      : null, // Or a sensible default like new Date().toISOString() if required
    end_date: validatedFormData.end_date
      ? dayjs(validatedFormData.end_date).isValid()
        ? dayjs(validatedFormData.end_date).toISOString()
        : validatedFormData.end_date // Already a string or invalid
      : null,
    grade: validatedFormData.grade || null,
    description: validatedFormData.description || null,
    display_order: validatedFormData.display_order || currentLength + 1,
    metadata: validatedFormData.metadata || null,
    highlights: (validatedFormData.highlights as string[] | null) || null,
  };
};

/**
 * Maps form data (which might use Dayjs objects for dates) to an UpdateEducationItemDto.
 * Ensures that dates are converted to ISO strings if they are Dayjs objects.
 * Omits the 'id' field as it's typically part of the URL path for updates.
 * All fields are optional for partial updates.
 */
export const mapToUpdateEducationDto = (
  id: string,
  formData: Partial<EducationItem> // Form data can be partial for updates
): UpdateEducationItemDto => {
  // Validate and parse the formData using Zod schema
  const validatedFormData = UpdateEducationItemSchema.parse({
    id,
    ...formData,
  });

  const dto: UpdateEducationItemDto = { id: validatedFormData.id };

  if (validatedFormData.institution_name !== undefined)
    dto.institution_name = validatedFormData.institution_name;
  if (validatedFormData.degree_name !== undefined)
    dto.degree_name = validatedFormData.degree_name || null;
  if (validatedFormData.field_of_study !== undefined)
    dto.field_of_study = validatedFormData.field_of_study || null;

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

  if (validatedFormData.grade !== undefined)
    dto.grade = validatedFormData.grade || null;
  if (validatedFormData.description !== undefined)
    dto.description = validatedFormData.description || null;
  if (validatedFormData.display_order !== undefined)
    dto.display_order = validatedFormData.display_order;
  if (validatedFormData.metadata !== undefined)
    dto.metadata = validatedFormData.metadata || null;
  if (validatedFormData.highlights !== undefined) {
    dto.highlights = (validatedFormData.highlights as string[] | null) || null;
  }

  return dto;
};
