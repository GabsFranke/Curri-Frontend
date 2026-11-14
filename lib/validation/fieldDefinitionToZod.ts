/**
 * Utility to convert FieldDefinition to Zod schemas
 *
 * This allows us to leverage Zod's validation capabilities while maintaining
 * the schema-driven architecture. It converts field definitions into Zod schemas
 * that can be used for field-level validation.
 */

import { z } from "zod";
import { FieldDefinition } from "@/types/profile-schema.types";
import { englishCommon, type CommonTranslator } from "@/lib/englishCommon";

/**
 * Convert a single FieldDefinition to a Zod schema
 */
export function fieldDefinitionToZod(field: FieldDefinition, t: CommonTranslator = englishCommon): z.ZodTypeAny {
  let schema: z.ZodTypeAny;

  // Base schema based on field type
  switch (field.type) {
    case "text":
    case "textarea":
    case "richText":
      schema = z.string();
      break;

    case "email":
      schema = z.string();
      // Email validation will be applied via validation rules
      // If no validation rules, add basic email validation
      if (!field.validation || !field.validation.some(r => r.type === 'email')) {
        schema = schema.refine(
          (val) => {
            if (!val || typeof val !== 'string' || val.trim() === '') return !field.required; // Empty allowed for optional
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
          },
          { message: t("validation.email") }
        );
      }
      break;

    case "phone":
      schema = z
        .string()
        .refine(
          (val) => {
            if (!val) return true; // Allow empty for optional fields
            // Basic phone validation: allows digits, spaces, dashes, parentheses, dots, and + prefix
            // Requires at least 7 digits total
            const digitCount = (val.match(/\d/g) || []).length;
            if (digitCount < 7) return false;
            // Check that it only contains valid phone characters
            return /^[\+\d\s\-\(\)\.]+$/.test(val);
          },
          { message: t("validation.phone") }
        );
      break;

    case "url":
      schema = z.string().url(t("validation.urlFormat"));
      break;

    case "date":
      schema = z
        .string()
        .regex(
          /^\d{4}-\d{2}-\d{2}$/,
          t("validation.date")
        );
      break;

    case "dateRange":
      schema = z.object({
        start_date: z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}$/,
            t("validation.date")
          ),
        end_date: z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}$/,
            t("validation.date")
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
          t("validation.min", { min: Number(field.min) })
        );
      }
      if (field.max !== undefined) {
        schema = (schema as z.ZodNumber).max(
          Number(field.max),
          t("validation.max", { max: Number(field.max) })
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
          key: z.string().min(1, t("validation.labelRequired")),
          value: z.string().url(t("validation.url")),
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
        case "required":
          if (schema instanceof z.ZodString) {
            schema = schema.min(1, rule.message);
          }
          break;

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

        case "email":
          if (schema instanceof z.ZodString) {
            schema = schema.refine(
              (val) => {
                if (!val || val.trim() === '') return true; // Allow empty for optional
                return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
              },
              { message: rule.message }
            );
          }
          break;

        case "pattern":
          if (rule.value instanceof RegExp && schema instanceof z.ZodString) {
            const pattern = rule.value;
            schema = schema.refine(
              (val) => {
                // For required fields, empty strings should fail here
                // For optional fields, empty strings should pass
                if (!val || val === '') {
                  // If field is required, fail validation
                  // If field is optional, pass validation
                  return !field.required;
                }
                // Non-empty values must match the pattern
                return pattern.test(val);
              },
              { message: rule.message }
            );
          }
          break;

        case "custom":
          // Only apply custom validator if there's no pattern rule with a validator
          // (to avoid duplicate validation)
          if (rule.validator && !rule.value) {
            schema = schema.refine(rule.validator, {
              message: rule.message,
            });
          }
          break;
      }
    }
  }

  // Handle required/optional at the end
  if (!field.required) {
    schema = schema.optional().nullable();
  } else if (schema instanceof z.ZodString && !field.validation?.some(r => r.type === 'required')) {
    // If required but no explicit required validation rule, add min length check
    schema = schema.min(1, t("validation.required", { label: field.label }));
  }

  return schema;
}

/**
 * Validate a single field value using its field definition
 *
 * Returns validation result with typed error messages
 */
export function validateField(
  field: FieldDefinition,
  value: unknown,
  t: CommonTranslator = englishCommon
): { success: true; data: unknown } | { success: false; error: string } {
  const schema = fieldDefinitionToZod(field, t);
  const result = schema.safeParse(value);

  if (result.success) {
    return { success: true, data: result.data };
  }

  // Extract the first error message from ZodError
  const errorMessage =
    result.error.issues[0]?.message || t("validation.invalid", { label: field.label });

  return { success: false, error: errorMessage };
}
