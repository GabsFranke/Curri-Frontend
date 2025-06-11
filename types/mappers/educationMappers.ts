import {
  EducationItem,
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/store/profileSlices/types";
import dayjs from "dayjs";

/**
 * Maps form data (which might use Dayjs objects for dates) to a CreateEducationItemDto.
 * Ensures that dates are converted to ISO strings as expected by the backend.
 * Provides default values for fields like display_order and highlights if not present.
 */
export const mapToCreateEducationDto = (
  formData: EducationItem, // Assuming formData from the form is shaped like EducationItem
  currentLength: number // Used for default display_order
): CreateEducationItemDto => {
  return {
    institution_name: formData.institution_name,
    degree_name: formData.degree_name || null,
    fieldOfStudy: formData.fieldOfStudy || null,
    startDate: formData.startDate
      ? dayjs(formData.startDate).isValid()
        ? dayjs(formData.startDate).toISOString()
        : formData.startDate // Already a string or invalid
      : null, // Or a sensible default like new Date().toISOString() if required
    endDate: formData.endDate
      ? dayjs(formData.endDate).isValid()
        ? dayjs(formData.endDate).toISOString()
        : formData.endDate // Already a string or invalid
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
  const dto: UpdateEducationItemDto = {};

  if (formData.institution_name !== undefined)
    dto.institution_name = formData.institution_name;
  if (formData.degree_name !== undefined)
    dto.degree_name = formData.degree_name || null;
  if (formData.fieldOfStudy !== undefined)
    dto.fieldOfStudy = formData.fieldOfStudy || null;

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
