import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { isValid, parseISO } from "date-fns";
import { intlLocale } from "@/lib/i18n/format";
import type { FieldDefinition, SectionSchema } from "@/types/profile-schema.types";

/** The `app` translator, as far as the schema messages need it (their keys are the schemas' own ids). */
interface SchemaMessages {
  (key: string): string;
  has(key: string): boolean;
  raw(key: string): unknown;
}

/** The words an empty date shows, by the English the schemas give it: the `app.profile.dates` messages. */
const EMPTY_DATE_KEYS: Record<string, "present" | "noExpiration"> = { Present: "present", "No expiration": "noExpiration" };

/**
 * A copy of a profile section's schema in the site language: its title, and each field's label,
 * placeholder, helper text, validation messages, option labels and dates. The schemas (config/schemas)
 * hold the English; the words come from `app.schemas.<schema id>` (a field by its key). What a message
 * file does not have stays as the schema has it.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function localizeSchema<T = any>(schema: SectionSchema<T>, t: SchemaMessages, tDates: (key: "present" | "noExpiration") => string, locale: string): SectionSchema<T> {
  const base = `schemas.${schema.id}`;
  const text = (key: string, fallback: string) => (t.has(key) ? t(key) : fallback);
  const list = (key: string): string[] | undefined => (t.has(key) ? (t.raw(key) as string[]) : undefined);

  const localizeField = (field: FieldDefinition, path: string): FieldDefinition => {
    const options = list(`${path}.options`);
    const messages = list(`${path}.validation`);
    return {
      ...field,
      label: text(`${path}.label`, field.label),
      ...(field.placeholder !== undefined && { placeholder: text(`${path}.placeholder`, field.placeholder) }),
      ...(field.helperText !== undefined && { helperText: text(`${path}.helperText`, field.helperText) }),
      ...(field.validation && { validation: field.validation.map((rule, index) => ({ ...rule, message: messages?.[index] ?? rule.message })) }),
      ...(field.options && { options: field.options.map((option, index) => ({ ...option, label: options?.[index] ?? option.label })) }),
      ...(field.fields && { fields: field.fields.map((nested) => localizeField(nested, `${path}.fields.${nested.key}`)) }),
      ...(field.type === "date" && { format: dateFormat(field, tDates, locale) }),
    };
  };

  return {
    ...schema,
    title: text(`${base}.title`, schema.title),
    fields: schema.fields.map((field) => localizeField(field, `${base}.fields.${field.key}`)),
  };
}

/** A date field's `format` in the site language: "Aug 2023" for the locale, and the schema's empty-date words ("Present") translated. */
function dateFormat(field: FieldDefinition, tDates: (key: "present" | "noExpiration") => string, locale: string) {
  const empty = field.format?.(undefined) ?? "";
  const emptyKey = EMPTY_DATE_KEYS[empty];
  return (value: unknown): string => {
    if (!value || typeof value !== "string") return emptyKey ? tDates(emptyKey) : empty;
    const date = parseISO(value);
    return isValid(date)
      ? new Intl.DateTimeFormat(intlLocale(locale), { month: "short", year: "numeric" }).format(date)
      : value;
  };
}

/** The section schemas in the site language, in the order given (see {@link localizeSchema}); pass a constant array. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useLocalizedSchemas(schemas: readonly SectionSchema<any>[]): SectionSchema<any>[] {
  const t = useTranslations("app");
  const tDates = useTranslations("app.profile.dates");
  const locale = useLocale();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the translators change only with the locale
  return useMemo(() => schemas.map((schema) => localizeSchema(schema, t as unknown as SchemaMessages, tDates, locale)), [schemas, locale]);
}
