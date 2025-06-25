import {
  PublicationItem,
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/store/profileSlices/types";
import { validateRequired } from "@/lib/validation/requiredFields";

// Maps frontend PublicationItem (or form data) to CreatePublicationItemDto for API create calls
export const toCreatePublicationItemDto = (
  itemData: Omit<PublicationItem, "id" | "display_order"> // display_order is usually set by backend or on list construction
): CreatePublicationItemDto => {
  // Validate required fields before mapping
  validateRequired(itemData, {
    title: true,
    publisher: false,
    publication_date: false,
    url: false,
    description: false,
    metadata: false,
    highlights: false,
  });

  return {
    title: itemData.title,
    publisher: itemData.publisher,
    publication_date: itemData.publication_date,
    url: itemData.url,
    description: itemData.description,
    metadata: itemData.metadata,
    highlights: itemData.highlights,
  };
};

// Maps frontend PublicationItem (or form data) to UpdatePublicationItemDto for API update calls
// The 'id' is typically passed as a URL parameter, not in the body for PATCH,
// but the DTO might include it if the backend expects it or for consistency.
// For this DTO, we'll assume 'id' is not part of the body payload for PATCH.
export const toUpdatePublicationItemDto = (
  itemData: Partial<Omit<PublicationItem, "id">> // Exclude 'id' from partial data
): UpdatePublicationItemDto => {
  // Validate required fields that are being updated
  const validationRules: Record<string, boolean> = {};
  Object.keys(itemData).forEach(key => {
    validationRules[key] = key === 'title';
  });
  validateRequired(itemData, validationRules);

  // Construct the DTO ensuring only relevant fields are passed
  const dto: UpdatePublicationItemDto = {};
  if (itemData.title !== undefined) dto.title = itemData.title;
  if (itemData.publisher !== undefined) dto.publisher = itemData.publisher;
  if (itemData.publication_date !== undefined)
    dto.publication_date = itemData.publication_date;
  if (itemData.url !== undefined) dto.url = itemData.url;
  if (itemData.description !== undefined)
    dto.description = itemData.description;
  if (itemData.display_order !== undefined)
    dto.display_order = itemData.display_order;
  if (itemData.metadata !== undefined) dto.metadata = itemData.metadata;
  if (itemData.highlights !== undefined) dto.highlights = itemData.highlights;
  return dto;
};

// Maps backend DTO (if different) or raw API response item back to frontend PublicationItem
// Assuming backend returns something directly mappable to PublicationItem for now.
// If the backend DTO structure is different, this mapper would need adjustments.
export const fromPublicationApiDto = (
  apiItem: PublicationItem
): PublicationItem => ({
  id: apiItem.id,
  title: apiItem.title,
  publisher: apiItem.publisher,
  publication_date: apiItem.publication_date,
  url: apiItem.url,
  description: apiItem.description,
  display_order: apiItem.display_order,
  metadata: apiItem.metadata,
  highlights: apiItem.highlights,
});
