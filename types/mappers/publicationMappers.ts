import {
  PublicationItem,
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/store/profileSlices/types";

// Maps frontend PublicationItem (or form data) to CreatePublicationItemDto for API create calls
export const toCreatePublicationItemDto = (
  itemData: Omit<PublicationItem, "id" | "display_order"> // display_order is usually set by backend or on list construction
): CreatePublicationItemDto => ({
  title: itemData.title,
  publisher: itemData.publisher,
  publicationDate: itemData.publicationDate,
  url: itemData.url,
  description: itemData.description,
  metadata: itemData.metadata,
  highlights: itemData.highlights,
});

// Maps frontend PublicationItem (or form data) to UpdatePublicationItemDto for API update calls
// The 'id' is typically passed as a URL parameter, not in the body for PATCH,
// but the DTO might include it if the backend expects it or for consistency.
// For this DTO, we'll assume 'id' is not part of the body payload for PATCH.
export const toUpdatePublicationItemDto = (
  itemData: Partial<Omit<PublicationItem, "id">> // Exclude 'id' from partial data
): UpdatePublicationItemDto => {
  // Construct the DTO ensuring only relevant fields are passed
  const dto: UpdatePublicationItemDto = {};
  if (itemData.title !== undefined) dto.title = itemData.title;
  if (itemData.publisher !== undefined) dto.publisher = itemData.publisher;
  if (itemData.publicationDate !== undefined)
    dto.publicationDate = itemData.publicationDate;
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
  publicationDate: apiItem.publicationDate,
  url: apiItem.url,
  description: apiItem.description,
  display_order: apiItem.display_order,
  metadata: apiItem.metadata,
  highlights: apiItem.highlights,
});
