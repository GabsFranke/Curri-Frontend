import { z } from "zod";

export const awardItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Title is required"),
  awarder: z.string().optional().nullable(),
  date: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.any().optional().nullable(),
  display_order: z.number().optional(),
});

export type AwardItemFormData = z.infer<typeof awardItemSchema>;
