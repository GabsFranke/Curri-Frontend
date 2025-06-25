import {
  CertificationItem,
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/store/profileSlices/types";
import { validateRequired } from "@/lib/validation/requiredFields";

/**
 * Maps a CertificationItem (frontend model) to a CreateCertificationItemDto (backend DTO).
 * @param item - The CertificationItem to map.
 * @returns The CreateCertificationItemDto.
 */
export function mapToCreateCertificationDto(
  item: CertificationItem
): CreateCertificationItemDto {
  // Validate required fields before mapping
  validateRequired(item, {
    name: true,
    issuing_organization: true,
    display_order: true,
    id: false,
    issue_date: false,
    expiration_date: false,
    credential_id: false,
    credential_url: false,
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, ...rest } = item; // Exclude client-side id
  return {
    ...rest,
    // Ensure display_order is explicitly set if it's not optional in DTO
    // and might be missing from a partially formed client-side item.
    display_order: item.display_order ?? 0, // Default if undefined
  };
}

/**
 * Maps a partial CertificationItem (frontend model, typically from a form)
 * to an UpdateCertificationItemDto (backend DTO).
 * @param item - The partial CertificationItem to map.
 * @returns The UpdateCertificationItemDto.
 */
export function mapToUpdateCertificationDto(
  item: Partial<CertificationItem>
): UpdateCertificationItemDto {
  // Validate required fields that are being updated
  const validationRules: Record<string, boolean> = {};
  Object.keys(item).forEach(key => {
    validationRules[key] = key === 'name' || key === 'issuing_organization';
  });
  validateRequired(item, validationRules);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, ...rest } = item; // Exclude client-side id if present

  const dto: UpdateCertificationItemDto = { ...rest };

  // Ensure display_order is handled if present
  if (item.display_order !== undefined) {
    dto.display_order = item.display_order;
  }

  // Handle optional fields: if they are explicitly set to null in the form,
  // they should be sent as null to the backend to clear them.
  // If they are undefined (not touched in the form), they shouldn't be sent.
  if (item.hasOwnProperty("issue_date")) {
    dto.issue_date =
      item.issue_date === undefined ? undefined : item.issue_date || null;
  }
  if (item.hasOwnProperty("expiration_date")) {
    dto.expiration_date =
      item.expiration_date === undefined
        ? undefined
        : item.expiration_date || null;
  }
  if (item.hasOwnProperty("credential_id")) {
    dto.credential_id =
      item.credential_id === undefined ? undefined : item.credential_id || null;
  }
  if (item.hasOwnProperty("credential_url")) {
    dto.credential_url =
      item.credential_url === undefined
        ? undefined
        : item.credential_url || null;
  }

  return dto;
}
