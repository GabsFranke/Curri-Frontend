import { z } from "zod";

export const projectItemSchema = z.object({
  id: z.string().optional(),
  project_name: z.string().min(1, "Project name is required"),
  role: z.string().optional().nullable(),
  project_url: z
    .string()
    .url("Please enter a valid URL")
    .optional()
    .or(z.literal(""))
    .nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  display_order: z.number().optional(),
});

// Schema for creating a new project item
export const CreateProjectItemSchema = projectItemSchema
  .pick({
    project_name: true,
    role: true,
    project_url: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    project_name: true, // Project name is always required for creation
  });

// Schema for updating an existing project item
export const UpdateProjectItemSchema = projectItemSchema
  .pick({
    id: true,
    project_name: true,
    role: true,
    project_url: true,
    description: true,
    highlights: true,
    metadata: true,
    display_order: true,
  })
  .partial()
  .required({
    id: true, // ID is required for updates
  });

export type ProjectItemFormData = z.infer<typeof projectItemSchema>;
export type CreateProjectItemDto = z.infer<typeof CreateProjectItemSchema>;
export type UpdateProjectItemDto = z.infer<typeof UpdateProjectItemSchema>;
