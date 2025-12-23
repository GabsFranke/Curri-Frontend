/**
 * Utility to convert FieldDefinition to Zod schemas
 *
 * This allows us to leverage Zod's validation capabilities while maintaining
 * the schema-driven architecture. It converts field definitions into Zod schemas
 * that can be used for field-level validation.
 */

import { z } from "zod";
import { FieldDefinition } from "@/types/profile-schema.types";

/**
 * Convert a single FieldDefinition to a Zod schema
 */
export function fieldDefinitionToZod(field: FieldDefinition): z.ZodTypeAny {
  let schema: z.ZodTypeAny;

  // Base schema based on field type
  switch (field.type) {
    case "text":
    case "textarea":
    case "richText":
      schema = field.required ? z.string().min(1, `${field.label} is required`) : z.string();
      break;

    case "email":
      schema = z.string().email("Invalid email address");
      break;

    case "phone":
      schema = z
        .string()
        .regex(/^[\d\s\-\+\(\)]+$/, "Invalid phone number format");
      break;

    case "url":
      schema = z.string().url("Invalid URL format");
      break;

    case "date":
      schema = z
        .string()
        .regex(
          /^\d{4}-\d{2}-\d{2}$/,
          "Invalid date format (expected YYYY-MM-DD)"
        );
      break;

    case "dateRange":
      schema = z.object({
        start_date: z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}$/,
            "Invalid date format (expected YYYY-MM-DD)"
          ),
        end_date: z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}$/,
            "Invalid date format (expected YYYY-MM-DD)"
          )
          .optional()
          .nullable(),
      });
      break;

    case "select":
      if (field.options && field.options.length > 0) {
        const values = field.options.map((opt) => opt.value);
        schema = z.enum(values as [string, ...string[]]);
      } else {
        schema = z.string();
      }
      break;

    case "multiSelect":
      if (field.options && field.options.length > 0) {
        const values = field.options.map((opt) => opt.value);
        schema = z.array(z.enum(values as [string, ...string[]]));
      } else {
        schema = z.array(z.string());
      }
      break;

    case "number":
      schema = z.number();
      if (field.min !== undefined) {
        schema = (schema as z.ZodNumber).min(
          Number(field.min),
          `Must be at least ${field.min}`
        );
      }
      if (field.max !== undefined) {
        schema = (schema as z.ZodNumber).max(
          Number(field.max),
          `Must be at most ${field.max}`
        );
      }
      break;

    case "boolean":
      schema = z.boolean();
      break;

    case "highlights":
      schema = z.array(z.string());
      break;

    case "links":
      schema = z.array(
        z.object({
          key: z.string().min(1, "Label is required"),
          value: z.string().url("Invalid URL"),
        })
      );
      break;

    case "metadata":
      schema = z.record(z.string(), z.unknown());
      break;

    default:
      schema = z.unknown();
  }

  // Apply validation rules from field definition
  if (field.validation) {
    for (const rule of field.validation) {
      switch (rule.type) {
        case "minLength":
          if (typeof rule.value === "number" && schema instanceof z.ZodString) {
            schema = schema.min(rule.value, rule.message);
          }
          break;

        case "maxLength":
          if (typeof rule.value === "number" && schema instanceof z.ZodString) {
            schema = schema.max(rule.value, rule.message);
          }
          break;

        case "pattern":
          if (rule.value instanceof RegExp && schema instanceof z.ZodString) {
            schema = schema.regex(rule.value, rule.message);
          }
          break;

        case "custom":
          if (rule.validator) {
            schema = schema.refine(rule.validator, {
              message: rule.message,
            });
          }
          break;
      }
    }
  }

  // Handle required/optional
  if (!field.required) {
    schema = schema.optional().nullable();
  }

  return schema;
}

/**
 * Create a Zod object schema from an array of field definitions
 *
 * This is useful for validating entire objects, but for field-level validation
 * in DynamicItemCard, we use fieldDefinitionToZod directly.
 */
export function createSchemaFromFields(
  fields: FieldDefinition[]
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const field of fields) {
    shape[field.key] = fieldDefinitionToZod(field);
  }

  return z.object(shape);
}

/**
 * Validate a single field value using its field definition
 *
 * Returns validation result with typed error messages
 */
export function validateField(
  field: FieldDefinition,
  value: unknown
): { success: true; data: unknown } | { success: false; error: string } {
  const schema = fieldDefinitionToZod(field);
  const result = schema.safeParse(value);

  if (result.success) {
    return { success: true, data: result.data };
  }

  // Extract the first error message from ZodError
  const errorMessage =
    result.error.issues[0]?.message || `Invalid ${field.label}`;

  return { success: false, error: errorMessage };
}
