import {
  AboutMeData,
  ExperienceItem,
  EducationItem,
  SkillItem,
  SkillsSummaryData,
  CertificationItem,
  ProjectItem,
  PublicationItem,
  AwardItem,
  VolunteerExperienceItem,
} from "@/store/profileSlices/types";

import {
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
} from "@/lib/validation/schemas/experienceSchema";
import {
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/lib/validation/schemas/educationSchema";
import {
  CreateSkillItemDto,
  UpdateSkillItemDto,
} from "@/lib/validation/schemas/skillSchema";
import {
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/lib/validation/schemas/certificationSchema";
import {
  CreateProjectItemDto,
  UpdateProjectItemDto,
} from "@/lib/validation/schemas/projectSchema";
import {
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/lib/validation/schemas/publicationSchema";
import {
  CreateAwardDto,
  UpdateAwardDto,
} from "@/lib/validation/schemas/awardSchema";
import {
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/lib/validation/schemas/volunteerExperienceSchema";

/**
 * Represents the full user profile data structure as returned by the backend API.
 * This is the main DTO for the entire profile view.
 */
export interface UserProfileDTO {
  userId: string;
  aboutMe?: AboutMeData;
  experience?: ExperienceItem[];
  education?: EducationItem[];
  skills?: SkillItem[];
  skillsSummary?: SkillsSummaryData;
  certifications?: CertificationItem[];
  projects?: ProjectItem[];
  publications?: PublicationItem[];
  awards?: AwardItem[];
  volunteerExperience?: VolunteerExperienceItem[];
}

export interface BulkUpdateExperienceDto {
  itemsToCreate?: CreateExperienceItemDto[];
  itemsToUpdate?: UpdateExperienceItemDto[];
  itemIdsToDelete?: string[];
}

export interface BulkUpdateEducationDto {
  itemsToCreate?: CreateEducationItemDto[];
  itemsToUpdate?: UpdateEducationItemDto[];
  itemIdsToDelete?: string[];
}

export interface BulkUpdateSkillsDto {
  itemsToCreate?: CreateSkillItemDto[];
  itemsToUpdate?: UpdateSkillItemDto[];
  itemIdsToDelete?: string[];
}

export interface BulkUpdateCertificationsDto {
  itemsToCreate?: CreateCertificationItemDto[];
  itemsToUpdate?: UpdateCertificationItemDto[];
  itemIdsToDelete?: string[];
}

export interface BulkUpdateProjectsDto {
  itemsToCreate?: CreateProjectItemDto[];
  itemsToUpdate?: UpdateProjectItemDto[];
  itemIdsToDelete?: string[];
}

export interface BulkUpdatePublicationsDto {
  itemsToCreate?: CreatePublicationItemDto[];
  itemsToUpdate?: UpdatePublicationItemDto[];
  itemIdsToDelete?: string[];
}

export interface BulkUpdateAwardsDto {
  itemsToCreate?: CreateAwardDto[];
  itemsToUpdate?: UpdateAwardDto[];
  itemIdsToDelete?: string[];
}

export interface BulkUpdateVolunteerExperienceDto {
  itemsToCreate?: CreateVolunteerExperienceItemDto[];
  itemsToUpdate?: UpdateVolunteerExperienceItemDto[];
  itemIdsToDelete?: string[];
}
