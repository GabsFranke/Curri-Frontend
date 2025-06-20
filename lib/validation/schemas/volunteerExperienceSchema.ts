import { z } from "zod";

export const volunteerExperienceItemSchema = z
  .object({
    id: z.string().optional(),
    role: z.string().min(1, "Role is required"),
    organization: z.string().min(1, "Organization is required"),
    cause: z.string().optional().nullable(),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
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

export type VolunteerExperienceItemFormData = z.infer<
  typeof volunteerExperienceItemSchema
>;
