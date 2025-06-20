import { z } from "zod";

export const educationItemSchema = z
  .object({
    id: z.string().optional(),
    institution_name: z.string().min(1, "Institution name is required"),
    degree_name: z.string().optional().nullable(),
    field_of_study: z.string().optional().nullable(),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
    grade: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    highlights: z.array(z.string()).optional().nullable(),
    metadata: z.any().optional().nullable(),
    display_order: z.number().optional(),
  })
  .refine(
    (data) => {
      if (data.start_date && data.end_date) {
        return new Date(data.end_date) > new Date(data.start_date);
      }
      return true;
    },
    {
      message: "End date must be after start date",
      path: ["end_date"],
    }
  );

export type EducationItemFormData = z.infer<typeof educationItemSchema>;
