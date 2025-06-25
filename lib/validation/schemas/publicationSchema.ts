import { z } from "zod";

export const publicationItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Title is required"),
  publisher: z.string().optional().nullable(),
  publication_date: z.string().optional().nullable(),
  url: z
    .string()
    .url("Please enter a valid URL")
    .optional()
    .or(z.literal(""))
    .nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  display_order: z.number().optional(),
});

// Schema for creating a new publication item
export const CreatePublicationItemSchema = publicationItemSchema
  .pick({
    title: true,
    publisher: true,
    publication_date: true,
    url: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    title: true, // Title is always required for creation
  });

// Schema for updating an existing publication item
export const UpdatePublicationItemSchema = publicationItemSchema
  .pick({
    id: true,
    title: true,
    publisher: true,
    publication_date: true,
    url: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    id: true, // ID is required for updates
  });

export type PublicationItemFormData = z.infer<typeof publicationItemSchema>;
export type CreatePublicationItemDto = z.infer<
  typeof CreatePublicationItemSchema
>;
export type UpdatePublicationItemDto = z.infer<
  typeof UpdatePublicationItemSchema
>;
