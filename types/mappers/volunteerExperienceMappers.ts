import {
  VolunteerExperienceItem,
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/store/profileSlices/types";

/**
 * Maps a frontend VolunteerExperienceItem to a CreateVolunteerExperienceItemDto.
 * Handles the conversion of `cause` from `null` to `undefined`.
 * @param item - The frontend volunteer experience item.
 * @param display_order - The calculated display order for the new item.
 * @returns The DTO for creating a new volunteer experience item.
 */
export const mapToCreateVolunteerExperienceDto = (
  item: Omit<VolunteerExperienceItem, "id" | "display_order"> & {
    display_order?: number;
  }, // Allow display_order to be passed if needed, or use provided
  default_display_order: number
): CreateVolunteerExperienceItemDto => {
  return {
    organization: item.organization,
    role: item.role,
    cause: item.cause === null ? undefined : item.cause,
    start_date: item.start_date === null ? undefined : item.start_date, // DTO expects string | undefined
    end_date: item.end_date, // DTO allows string | null | undefined
    description: item.description === null ? undefined : item.description,
    display_order: item.display_order ?? default_display_order,
    metadata: item.metadata === null ? undefined : item.metadata,
    highlights: item.highlights === null ? undefined : item.highlights,
  };
};

/**
 * Maps a frontend VolunteerExperienceItem to an UpdateVolunteerExperienceItemDto.
 * Handles the conversion of `cause` from `null` to `undefined`.
 * All fields in the DTO are optional.
 * @param item - The frontend volunteer experience item with updates.
 * @returns The DTO for updating an existing volunteer experience item.
 */
export const mapToUpdateVolunteerExperienceDto = (
  item: Partial<VolunteerExperienceItem> // Partial because not all fields might be present for an update
): UpdateVolunteerExperienceItemDto => {
  const dto: UpdateVolunteerExperienceItemDto = {};

  if (item.organization !== undefined) dto.organization = item.organization;
  if (item.role !== undefined) dto.role = item.role;
  if (item.cause !== undefined)
    dto.cause = item.cause === null ? undefined : item.cause;
  if (item.start_date !== undefined)
    dto.start_date = item.start_date === null ? undefined : item.start_date;
  if (item.end_date !== undefined) dto.end_date = item.end_date; // DTO allows null
  if (item.description !== undefined)
    dto.description = item.description === null ? undefined : item.description;
  if (item.display_order !== undefined) dto.display_order = item.display_order;
  if (item.metadata !== undefined)
    dto.metadata = item.metadata === null ? undefined : item.metadata;
  if (item.highlights !== undefined)
    dto.highlights = item.highlights === null ? undefined : item.highlights;

  return dto;
};

/**
 * Maps a backend VolunteerExperienceItem DTO (or a similar structure after API response)
 * to a frontend VolunteerExperienceItem.
 * This is useful if the backend returns an item that needs to be integrated into the frontend state.
 * @param backendItem - The item data from the backend.
 * @returns The frontend volunteer experience item.
 */
export const mapBackendVolunteerExperienceToFrontend = (
  backendItem: VolunteerExperienceItem // Replace 'any' with the actual backend DTO type if available
): VolunteerExperienceItem => {
  // Ensure all fields required by VolunteerExperienceItem are present,
  // providing defaults or handling nulls as needed.
  return {
    id: backendItem.id,
    organization: backendItem.organization,
    role: backendItem.role,
    cause: backendItem.cause ?? null, // Ensure null if undefined from backend
    start_date: backendItem.start_date ?? null,
    end_date: backendItem.end_date ?? null,
    description: backendItem.description ?? null,
    display_order: backendItem.display_order ?? 0,
    metadata: backendItem.metadata ?? null,
    highlights: backendItem.highlights ?? null,
  };
};
