import { SkillItem } from "@/store/profileSlices/types";
import {
  CreateSkillItemSchema,
  UpdateSkillItemSchema,
  CreateSkillItemDto,
  UpdateSkillItemDto,
} from "@/lib/validation/schemas/skillSchema";

/**
 * Maps form data to a CreateSkillItemDto.
 */
export const mapToCreateSkillDto = (
  formData: SkillItem,
  currentLength: number
): CreateSkillItemDto => {
  // Validate and parse the formData using Zod schema
  const validatedFormData = CreateSkillItemSchema.parse(formData);

  return {
    skill_name: validatedFormData.skill_name,
    category: validatedFormData.category || null,
    proficiency: validatedFormData.proficiency || null,
    display_order: validatedFormData.display_order || currentLength + 1,
  };
};

/**
 * Maps form data to an UpdateSkillItemDto.
 * All fields are optional for partial updates.
 */
export const mapToUpdateSkillDto = (
  formData: Partial<SkillItem>
): UpdateSkillItemDto => {
  // Validate and parse the formData using Zod schema
  const validatedFormData = UpdateSkillItemSchema.parse(formData);

  const dto: UpdateSkillItemDto = {
    id: validatedFormData.id,
  };

  if (validatedFormData.skill_name !== undefined)
    dto.skill_name = validatedFormData.skill_name;
  if (validatedFormData.category !== undefined)
    dto.category = validatedFormData.category || null;
  if (validatedFormData.proficiency !== undefined)
    dto.proficiency = validatedFormData.proficiency || null;
  if (validatedFormData.display_order !== undefined)
    dto.display_order = validatedFormData.display_order;

  return dto;
};
