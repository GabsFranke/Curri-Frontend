import { z } from "zod";

export const linkSchema = z.object({
  key: z.string().min(1, "Link name cannot be empty."),
  value: z
    .string()
    .url("Please enter a valid URL (e.g., https://example.com)."),
});

export const linksSchema = z.array(linkSchema);
