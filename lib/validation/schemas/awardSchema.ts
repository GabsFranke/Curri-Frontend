import { z } from "zod";

export const awardItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Title is required"),
  awarder: z.string().optional().nullable(),
  date: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  display_order: z.number().optional(),
});

// Schema for creating a new award item (all fields required for creation, except optional ones)
export const CreateAwardSchema = awardItemSchema
  .pick({
    title: true,
    awarder: true,
    date: true,
    description: true,
    metadata: true,
    highlights: true,
  })
  .partial()
  .required({
    title: true, // Title is always required for creation
  });

// Schema for updating an existing award item (all fields optional for update)
export const UpdateAwardSchema = awardItemSchema
  .pick({
    id: true,
    title: true,
    awarder: true,
    date: true,
    description: true,
    metadata: true,
    highlights: true,
    display_order: true,
  })
  .partial()
  .required({
    id: true, // ID is required for updates
  });

export type AwardItemFormData = z.infer<typeof awardItemSchema>;
export type CreateAwardDto = z.infer<typeof CreateAwardSchema>;
export type UpdateAwardDto = z.infer<typeof UpdateAwardSchema>;
