import { z } from "zod";

export const certificationItemSchema = z
  .object({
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
  })
  .refine(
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
