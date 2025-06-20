import {
  SkillItem,
  CreateSkillItemDto,
  UpdateSkillItemDto,
} from "@/store/profileSlices/types";

/**
 * Maps form data to a CreateSkillItemDto.
 */
export const mapToCreateSkillDto = (
  formData: SkillItem,
  currentLength: number
): CreateSkillItemDto => {
  return {
    skill_name: formData.skill_name,
    category: formData.category || null,
    proficiency: formData.proficiency || null,
    display_order: formData.display_order || currentLength + 1,
  };
};

/**
 * Maps form data to an UpdateSkillItemDto.
 * All fields are optional for partial updates.
 */
export const mapToUpdateSkillDto = (
  formData: Partial<SkillItem>
): UpdateSkillItemDto => {
  const dto: UpdateSkillItemDto = {};

  if (formData.skill_name !== undefined) dto.skill_name = formData.skill_name;
  if (formData.category !== undefined) dto.category = formData.category || null;
  if (formData.proficiency !== undefined)
    dto.proficiency = formData.proficiency || null;
  if (formData.display_order !== undefined)
    dto.display_order = formData.display_order;

  return dto;
};
