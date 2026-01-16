import { z } from "zod";
import { linksSchema } from "./linkSchema";

export const aboutMeSchema = z.object({
  name: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  email: z.string().email("Please enter a valid email").optional().nullable(),
  phone: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  links: linksSchema.optional().nullable(),
  metadata: z.any().optional().nullable(),
});

export type AboutMeFormData = z.infer<typeof aboutMeSchema>;
