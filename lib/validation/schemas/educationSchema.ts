import { z } from "zod";

const baseEducationObjectSchema = z.object({
  id: z.string().optional(),
  institution_name: z.string().min(1, "Institution name is required"),
  degree_name: z.string().optional().nullable(),
  field_of_study: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  grade: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  display_order: z.number().optional(),
});

export const educationItemSchema = baseEducationObjectSchema.refine(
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

// Schema for creating a new education item
export const CreateEducationItemSchema = baseEducationObjectSchema
  .pick({
    institution_name: true,
    degree_name: true,
    field_of_study: true,
    start_date: true,
    end_date: true,
    grade: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    institution_name: true, // Institution name is always required for creation
  });

// Schema for updating an existing education item
export const UpdateEducationItemSchema = baseEducationObjectSchema
  .pick({
    id: true,
    institution_name: true,
    degree_name: true,
    field_of_study: true,
    start_date: true,
    end_date: true,
    grade: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    id: true, // ID is required for updates
  });

export type EducationItemFormData = z.infer<typeof educationItemSchema>;
export type CreateEducationItemDto = z.infer<typeof CreateEducationItemSchema>;
export type UpdateEducationItemDto = z.infer<typeof UpdateEducationItemSchema>;
