import { z } from "zod";

const baseExperienceObjectSchema = z.object({
  id: z.string().optional(),
  job_title: z.string().min(1, "Job title is required"),
  company_name: z.string().min(1, "Company name is required"),
  location: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  display_order: z.number().optional(),
});

export const experienceItemSchema = baseExperienceObjectSchema.refine(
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

// Schema for creating a new experience item
export const CreateExperienceItemSchema = baseExperienceObjectSchema
  .pick({
    job_title: true,
    company_name: true,
    location: true,
    start_date: true,
    end_date: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    job_title: true,
    company_name: true,
    start_date: true,
  });

// Schema for updating an existing experience item
export const UpdateExperienceItemSchema = baseExperienceObjectSchema
  .pick({
    id: true,
    job_title: true,
    company_name: true,
    location: true,
    start_date: true,
    end_date: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    id: true,
  });

export type ExperienceItemFormData = z.infer<typeof experienceItemSchema>;
export type CreateExperienceItemDto = z.infer<
  typeof CreateExperienceItemSchema
>;
export type UpdateExperienceItemDto = z.infer<
  typeof UpdateExperienceItemSchema
>;
