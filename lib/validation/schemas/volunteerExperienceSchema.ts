import { z } from "zod";

const baseVolunteerExperienceObjectSchema = z.object({
  id: z.string().optional(),
  role: z.string().min(1, "Role is required"),
  organization: z.string().min(1, "Organization is required"),
  cause: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  display_order: z.number().optional(),
});

export const volunteerExperienceItemSchema =
  baseVolunteerExperienceObjectSchema.refine(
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

// Schema for creating a new volunteer experience item
export const CreateVolunteerExperienceItemSchema =
  baseVolunteerExperienceObjectSchema
    .pick({
      organization: true,
      role: true,
      cause: true,
      start_date: true,
      end_date: true,
      description: true,
      highlights: true,
      metadata: true,
      display_order: true,
    })
    .partial()
    .required({
      organization: true,
      role: true,
    });

// Schema for updating an existing volunteer experience item
export const UpdateVolunteerExperienceItemSchema =
  baseVolunteerExperienceObjectSchema
    .pick({
      id: true,
      organization: true,
      role: true,
      cause: true,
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

export type VolunteerExperienceItemFormData = z.infer<
  typeof volunteerExperienceItemSchema
>;
export type CreateVolunteerExperienceItemDto = z.infer<
  typeof CreateVolunteerExperienceItemSchema
>;
export type UpdateVolunteerExperienceItemDto = z.infer<
  typeof UpdateVolunteerExperienceItemSchema
>;
