import { createTranslator } from "next-intl";
import en from "@/messages/en";
import {
  aboutMeSchema,
  awardsSchema,
  certificationsSchema,
  educationSchema,
  experienceSchema,
  projectsSchema,
  publicationsSchema,
  skillsSchema,
  skillsSummarySchema,
  volunteerExperienceSchema,
} from "@/config/schemas";
import type { FieldDefinition, SectionSchema } from "@/types/profile-schema.types";
import { localizeSchema } from "../localizeSchema";

const schemas = [
  aboutMeSchema,
  experienceSchema,
  educationSchema,
  skillsSchema,
  skillsSummarySchema,
  certificationsSchema,
  projectsSchema,
  publicationsSchema,
  awardsSchema,
  volunteerExperienceSchema,
] as SectionSchema[];

const t = createTranslator({ locale: "en", messages: en, namespace: "app" }) as never;
const tDates = createTranslator({ locale: "en", messages: en, namespace: "app.profile.dates" }) as never;

/** What a field shows the user, without its functions. */
const text = (field: FieldDefinition): unknown => ({
  label: field.label,
  placeholder: field.placeholder,
  helperText: field.helperText,
  validation: field.validation?.map((rule) => rule.message),
  options: field.options?.map((option) => option.label),
  fields: field.fields?.map(text),
});

describe("localizeSchema in English", () => {
  it.each(schemas.map((schema) => [schema.id, schema] as const))("keeps every word of the %s schema", (_id, schema) => {
    const localized = localizeSchema(schema, t, tDates, "en");
    expect(localized.title).toBe(schema.title);
    expect(localized.fields.map(text)).toEqual(schema.fields.map(text));
  });

  it("formats dates as the schemas did, and names an empty end date", () => {
    const localized = localizeSchema(experienceSchema as SectionSchema, t, tDates, "en");
    const start = localized.fields.find((field) => field.key === "start_date")!;
    const end = localized.fields.find((field) => field.key === "end_date")!;
    expect(start.format?.("2023-08-15")).toBe("Aug 2023");
    expect(start.format?.("")).toBe("");
    expect(end.format?.("")).toBe("Present");
    const expiry = localizeSchema(certificationsSchema as SectionSchema, t, tDates, "en").fields.find((field) => field.key === "expiration_date")!;
    expect(expiry.format?.(null)).toBe("No expiration");
  });
});
