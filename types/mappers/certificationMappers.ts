import { CertificationItem } from "@/store/profileSlices/types";
import {
  CreateCertificationItemSchema,
  UpdateCertificationItemSchema,
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/lib/validation/schemas/certificationSchema";

/**
 * Maps a CertificationItem (frontend model) to a CreateCertificationItemDto (backend DTO).
 * @param item - The CertificationItem to map.
 * @returns The CreateCertificationItemDto.
 */
export function mapToCreateCertificationDto(
  item: CertificationItem
): CreateCertificationItemDto {
  // Validate and parse the item using Zod schema
  const validatedItem = CreateCertificationItemSchema.parse(item);

  // The client-side id is excluded by the schema parsing.
  return {
    ...validatedItem,
    // Ensure display_order is explicitly set if it's not optional in DTO
    // and might be missing from a partially formed client-side item.
    display_order: validatedItem.display_order ?? 0, // Default if undefined
  };
}

/**
 * Maps a partial CertificationItem (frontend model, typically from a form)
 * to an UpdateCertificationItemDto (backend DTO).
 * @param item - The partial CertificationItem to map.
 * @returns The UpdateCertificationItemDto.
 */
export function mapToUpdateCertificationDto(
  id: string,
  item: Partial<CertificationItem>
): UpdateCertificationItemDto {
  // Validate and parse the item using Zod schema
  const validatedItem = UpdateCertificationItemSchema.parse({ id, ...item });

  const { id: _id, ...rest } = validatedItem;

  const dto: UpdateCertificationItemDto = { id: validatedItem.id, ...rest };

  // Ensure display_order is handled if present
  if (validatedItem.display_order !== undefined) {
    dto.display_order = validatedItem.display_order;
  }

  // Handle optional fields: if they are explicitly set to null in the form,
  // they should be sent as null to the backend to clear them.
  // If they are undefined (not touched in the form), they shouldn't be sent.
  if (validatedItem.hasOwnProperty("issue_date")) {
    dto.issue_date =
      validatedItem.issue_date === undefined
        ? undefined
        : validatedItem.issue_date || null;
  }
  if (validatedItem.hasOwnProperty("expiration_date")) {
    dto.expiration_date =
      validatedItem.expiration_date === undefined
        ? undefined
        : validatedItem.expiration_date || null;
  }
  if (validatedItem.hasOwnProperty("credential_id")) {
    dto.credential_id =
      validatedItem.credential_id === undefined
        ? undefined
        : validatedItem.credential_id || null;
  }
  if (validatedItem.hasOwnProperty("credential_url")) {
    dto.credential_url =
      validatedItem.credential_url === undefined
        ? undefined
        : validatedItem.credential_url || null;
  }

  return dto;
}
