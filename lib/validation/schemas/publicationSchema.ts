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
  metadata: z.any().optional().nullable(),
  display_order: z.number().optional(),
});

export type PublicationItemFormData = z.infer<typeof publicationItemSchema>;
