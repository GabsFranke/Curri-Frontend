import {
  EducationItem,
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/store/profileSlices/types";
import dayjs from "dayjs";
import { validateRequired } from "@/lib/validation/requiredFields";

/**
 * Maps form data (which might use Dayjs objects for dates) to a CreateEducationItemDto.
 * Ensures that dates are converted to ISO strings as expected by the backend.
 * Provides default values for fields like display_order and highlights if not present.
 */
export const mapToCreateEducationDto = (
  formData: EducationItem, // Assuming formData from the form is shaped like EducationItem
  currentLength: number // Used for default display_order
): CreateEducationItemDto => {
  // Validate required fields before mapping
  validateRequired(formData, {
    institution_name: true,
    display_order: true,
    id: false,
    degree_name: false,
    field_of_study: false,
    start_date: false,
    end_date: false,
    grade: false,
    description: false,
    metadata: false,
    highlights: false,
  });

  return {
    institution_name: formData.institution_name,
    degree_name: formData.degree_name || null,
    field_of_study: formData.field_of_study || null,
    start_date: formData.start_date
      ? dayjs(formData.start_date).isValid()
        ? dayjs(formData.start_date).toISOString()
        : formData.start_date // Already a string or invalid
      : null, // Or a sensible default like new Date().toISOString() if required
    end_date: formData.end_date
      ? dayjs(formData.end_date).isValid()
        ? dayjs(formData.end_date).toISOString()
        : formData.end_date // Already a string or invalid
      : null,
    grade: formData.grade || null,
    description: formData.description || null,
    display_order: formData.display_order || currentLength + 1,
    metadata: formData.metadata || null,
    highlights: (formData.highlights as string[] | null) || null,
  };
};

/**
 * Maps form data (which might use Dayjs objects for dates) to an UpdateEducationItemDto.
 * Ensures that dates are converted to ISO strings if they are Dayjs objects.
 * Omits the 'id' field as it's typically part of the URL path for updates.
 * All fields are optional for partial updates.
 */
export const mapToUpdateEducationDto = (
  formData: Partial<EducationItem> // Form data can be partial for updates
): UpdateEducationItemDto => {
  // Validate required fields that are being updated
  const validationRules: Record<string, boolean> = {};
  Object.keys(formData).forEach(key => {
    validationRules[key] = key === 'institution_name';
  });
  validateRequired(formData, validationRules);

  const dto: UpdateEducationItemDto = {};

  if (formData.institution_name !== undefined)
    dto.institution_name = formData.institution_name;
  if (formData.degree_name !== undefined)
    dto.degree_name = formData.degree_name || null;
  if (formData.field_of_study !== undefined)
    dto.field_of_study = formData.field_of_study || null;

  if (formData.start_date !== undefined) {
    dto.start_date = formData.start_date
      ? dayjs(formData.start_date).isValid()
        ? dayjs(formData.start_date).toISOString()
        : (formData.start_date as string) // Assume it's already a string if not Dayjs
      : null;
  }
  if (formData.end_date !== undefined) {
    dto.end_date = formData.end_date
      ? dayjs(formData.end_date).isValid()
        ? dayjs(formData.end_date).toISOString()
        : (formData.end_date as string) // Assume it's already a string if not Dayjs
      : null;
  }

  if (formData.grade !== undefined) dto.grade = formData.grade || null;
  if (formData.description !== undefined)
    dto.description = formData.description || null;
  if (formData.display_order !== undefined)
    dto.display_order = formData.display_order;
  if (formData.metadata !== undefined) dto.metadata = formData.metadata || null;
  if (formData.highlights !== undefined) {
    dto.highlights = (formData.highlights as string[] | null) || null;
  }

  return dto;
};
