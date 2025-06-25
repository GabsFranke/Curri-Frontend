import { PublicationItem } from "@/store/profileSlices/types";
import {
  CreatePublicationItemSchema,
  UpdatePublicationItemSchema,
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/lib/validation/schemas/publicationSchema";

// Maps frontend PublicationItem (or form data) to CreatePublicationItemDto for API create calls
export const toCreatePublicationItemDto = (
  itemData: Omit<PublicationItem, "id" | "display_order"> // display_order is usually set by backend or on list construction
): CreatePublicationItemDto => {
  // Validate and parse the itemData using Zod schema
  const validatedItemData = CreatePublicationItemSchema.parse(itemData);

  return {
    title: validatedItemData.title,
    publisher: validatedItemData.publisher,
    publication_date: validatedItemData.publication_date,
    url: validatedItemData.url,
    description: validatedItemData.description,
    metadata: validatedItemData.metadata,
    highlights: validatedItemData.highlights,
  };
};

// Maps frontend PublicationItem (or form data) to UpdatePublicationItemDto for API update calls
// The 'id' is typically passed as a URL parameter, not in the body for PATCH,
// but the DTO might include it if the backend expects it or for consistency.
// For this DTO, we'll assume 'id' is not part of the body payload for PATCH.
export const toUpdatePublicationItemDto = (
  id: string,
  itemData: Partial<PublicationItem>
): UpdatePublicationItemDto => {
  // Validate and parse the itemData using Zod schema
  const validatedItemData = UpdatePublicationItemSchema.parse({
    id,
    ...itemData,
  });

  // Construct the DTO ensuring only relevant fields are passed
  const dto: UpdatePublicationItemDto = { id: validatedItemData.id };
  if (validatedItemData.title !== undefined)
    dto.title = validatedItemData.title;
  if (validatedItemData.publisher !== undefined)
    dto.publisher = validatedItemData.publisher;
  if (validatedItemData.publication_date !== undefined)
    dto.publication_date = validatedItemData.publication_date;
  if (validatedItemData.url !== undefined) dto.url = validatedItemData.url;
  if (validatedItemData.description !== undefined)
    dto.description = validatedItemData.description;
  if (validatedItemData.display_order !== undefined)
    dto.display_order = validatedItemData.display_order;
  if (validatedItemData.metadata !== undefined)
    dto.metadata = validatedItemData.metadata;
  if (validatedItemData.highlights !== undefined)
    dto.highlights = validatedItemData.highlights;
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
