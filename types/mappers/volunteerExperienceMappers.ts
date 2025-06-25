import { VolunteerExperienceItem } from "@/store/profileSlices/types";
import {
  CreateVolunteerExperienceItemSchema,
  UpdateVolunteerExperienceItemSchema,
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/lib/validation/schemas/volunteerExperienceSchema";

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
  // Validate and parse the item using Zod schema
  const validatedItem = CreateVolunteerExperienceItemSchema.parse(item);

  return {
    organization: validatedItem.organization,
    role: validatedItem.role,
    cause: validatedItem.cause === null ? undefined : validatedItem.cause,
    start_date:
      validatedItem.start_date === null ? undefined : validatedItem.start_date, // DTO expects string | undefined
    end_date: validatedItem.end_date, // DTO allows string | null | undefined
    description:
      validatedItem.description === null
        ? undefined
        : validatedItem.description,
    display_order: validatedItem.display_order ?? default_display_order,
    metadata:
      validatedItem.metadata === null ? undefined : validatedItem.metadata,
    highlights:
      validatedItem.highlights === null ? undefined : validatedItem.highlights,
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
  // Validate and parse the item using Zod schema
  const validatedItem = UpdateVolunteerExperienceItemSchema.parse(item);

  const dto: UpdateVolunteerExperienceItemDto = {
    id: validatedItem.id,
  };

  if (validatedItem.organization !== undefined)
    dto.organization = validatedItem.organization;
  if (validatedItem.role !== undefined) dto.role = validatedItem.role;
  if (validatedItem.cause !== undefined)
    dto.cause = validatedItem.cause === null ? undefined : validatedItem.cause;
  if (validatedItem.start_date !== undefined)
    dto.start_date =
      validatedItem.start_date === null ? undefined : validatedItem.start_date;
  if (validatedItem.end_date !== undefined)
    dto.end_date = validatedItem.end_date; // DTO allows null
  if (validatedItem.description !== undefined)
    dto.description =
      validatedItem.description === null
        ? undefined
        : validatedItem.description;
  if (validatedItem.display_order !== undefined)
    dto.display_order = validatedItem.display_order;
  if (validatedItem.metadata !== undefined)
    dto.metadata =
      validatedItem.metadata === null ? undefined : validatedItem.metadata;
  if (validatedItem.highlights !== undefined)
    dto.highlights =
      validatedItem.highlights === null ? undefined : validatedItem.highlights;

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
