import { z } from "zod";

const baseCertificationObjectSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Certification name is required"),
  issuing_organization: z.string().min(1, "Issuing organization is required"),
  issue_date: z.string().optional().nullable(),
  expiration_date: z.string().optional().nullable(),
  credential_id: z.string().optional().nullable(),
  credential_url: z
    .string()
    .url("Please enter a valid URL")
    .optional()
    .or(z.literal(""))
    .nullable(),
  display_order: z.number().optional(),
});

export const certificationItemSchema = baseCertificationObjectSchema.refine(
  (data) => {
    if (data.issue_date && data.expiration_date) {
      return new Date(data.expiration_date) > new Date(data.issue_date);
    }
    return true;
  },
  {
    message: "Expiration date must be after issue date",
    path: ["expiration_date"],
  }
);

export type CertificationItemFormData = z.infer<typeof certificationItemSchema>;

// Schema for creating a new certification item
export const CreateCertificationItemSchema = baseCertificationObjectSchema
  .pick({
    name: true,
    issuing_organization: true,
    issue_date: true,
    expiration_date: true,
    credential_id: true,
    credential_url: true,
    display_order: true,
  })
  .partial()
  .required({
    name: true,
    issuing_organization: true,
  });

// Schema for updating an existing certification item
export const UpdateCertificationItemSchema = baseCertificationObjectSchema
  .pick({
    id: true,
    name: true,
    issuing_organization: true,
    issue_date: true,
    expiration_date: true,
    credential_id: true,
    credential_url: true,
    display_order: true,
  })
  .partial()
  .required({
    id: true,
  });

export type CreateCertificationItemDto = z.infer<
  typeof CreateCertificationItemSchema
>;
export type UpdateCertificationItemDto = z.infer<
  typeof UpdateCertificationItemSchema
>;
