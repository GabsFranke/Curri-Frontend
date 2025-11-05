import { axiosInstance } from "./client";
import {
  ExperienceItem,
  EducationItem,
  SkillItem,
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
import {
  BulkUpdateExperienceDto,
  BulkUpdateEducationDto,
  BulkUpdateSkillsDto,
  BulkUpdateCertificationsDto,
  BulkUpdateProjectsDto,
  BulkUpdatePublicationsDto,
  BulkUpdateAwardsDto,
  BulkUpdateVolunteerExperienceDto,
} from "@/components/dashboard/profile/types/profile.dto.types";
import logger from "../logger";

export const fetchUserProfile = async () => {
  const response = await axiosInstance.get("/api/v1/users/me/profile");
  return response.data;
};

export const updateUserProfileSection = (
  sectionName: string,
  data: Record<string, unknown>
) => axiosInstance.patch(`/api/v1/users/me/profile/${sectionName}`, data);

export const requestProfileSectionSuggestions = (sectionName: string) =>
  axiosInstance.post(`/api/v1/profile/${sectionName}/sync-suggestions`, {});

export const deleteUserProfileSection = (sectionName: string) =>
  axiosInstance.delete(`/api/v1/users/me/profile/${sectionName}`);

// Experience
export const bulkUpdateExperience = async (
  data: BulkUpdateExperienceDto
): Promise<ExperienceItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/experience",
    data
  );
  return response.data;
};

export const addExperienceItemApi = async (
  data: CreateExperienceItemDto
): Promise<ExperienceItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/experience",
    data
  );
  return response.data;
};

export const updateExperienceItemApi = async (
  itemId: string,
  data: UpdateExperienceItemDto
): Promise<ExperienceItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/experience/${itemId}`,
    data
  );
  return response.data;
};

export const deleteExperienceItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/experience/${itemId}`);
};

// Education
export const bulkUpdateEducation = async (
  data: BulkUpdateEducationDto
): Promise<EducationItem[]> => {
  logger.debug("[API Client] bulkUpdateEducation called with data:", data);
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/education",
    data
  );
  logger.debug("[API Client] bulkUpdateEducation response:", response.data);
  return response.data;
};

export const addEducationItemApi = async (
  data: CreateEducationItemDto
): Promise<EducationItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/education",
    data
  );
  return response.data;
};

export const updateEducationItemApi = async (
  itemId: string,
  data: UpdateEducationItemDto
): Promise<EducationItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/education/${itemId}`,
    data
  );
  return response.data;
};

export const deleteEducationItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/education/${itemId}`);
};

// Skills
export const bulkUpdateSkills = async (
  data: BulkUpdateSkillsDto
): Promise<SkillItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/skills",
    data
  );
  return response.data;
};

export const addSkillItemApi = async (
  data: CreateSkillItemDto
): Promise<SkillItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/skills",
    data
  );
  return response.data;
};

export const updateSkillItemApi = async (
  itemId: string,
  data: UpdateSkillItemDto
): Promise<SkillItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/skills/${itemId}`,
    data
  );
  return response.data;
};

export const deleteSkillItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/skills/${itemId}`);
};

// Certifications
export const bulkUpdateCertifications = async (
  data: BulkUpdateCertificationsDto
): Promise<CertificationItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/certifications",
    data
  );
  return response.data;
};

export const addCertificationItemApi = async (
  data: CreateCertificationItemDto
): Promise<CertificationItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/certifications",
    data
  );
  return response.data;
};

export const updateCertificationItemApi = async (
  itemId: string,
  data: UpdateCertificationItemDto
): Promise<CertificationItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/certifications/${itemId}`,
    data
  );
  return response.data;
};

export const deleteCertificationItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(
    `/api/v1/users/me/profile/certifications/${itemId}`
  );
};

// Projects
export const bulkUpdateProjects = async (
  data: BulkUpdateProjectsDto
): Promise<ProjectItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/projects",
    data
  );
  return response.data;
};

export const addProjectItemApi = async (
  data: CreateProjectItemDto
): Promise<ProjectItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/projects",
    data
  );
  return response.data;
};

export const updateProjectItemApi = async (
  itemId: string,
  data: UpdateProjectItemDto
): Promise<ProjectItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/projects/${itemId}`,
    data
  );
  return response.data;
};

export const deleteProjectItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/projects/${itemId}`);
};

// Publications
export const bulkUpdatePublications = async (
  data: BulkUpdatePublicationsDto
): Promise<PublicationItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/publications",
    data
  );
  return response.data;
};

export const getPublicationItemsApi = async (): Promise<PublicationItem[]> => {
  const response = await axiosInstance.get(
    "/api/v1/users/me/profile/publications"
  );
  return response.data;
};

export const addPublicationItemApi = async (
  data: CreatePublicationItemDto
): Promise<PublicationItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/publications",
    data
  );
  return response.data;
};

export const updatePublicationItemApi = async (
  itemId: string,
  data: UpdatePublicationItemDto
): Promise<PublicationItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/publications/${itemId}`,
    data
  );
  return response.data;
};

export const deletePublicationItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/publications/${itemId}`);
};

// Awards
export const bulkUpdateAwards = async (
  data: BulkUpdateAwardsDto
): Promise<AwardItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/awards",
    data
  );
  return response.data;
};

export const addAwardItemApi = async (
  data: CreateAwardDto
): Promise<AwardItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/awards",
    data
  );
  return response.data;
};

export const updateAwardItemApi = async (
  itemId: string,
  data: UpdateAwardDto
): Promise<AwardItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/awards/${itemId}`,
    data
  );
  return response.data;
};

export const deleteAwardItemApi = async (itemId: string): Promise<void> => {
  await axiosInstance.delete(`/api/v1/users/me/profile/awards/${itemId}`);
};

// Volunteer Experience
export const bulkUpdateVolunteerExperience = async (
  data: BulkUpdateVolunteerExperienceDto
): Promise<VolunteerExperienceItem[]> => {
  const response = await axiosInstance.patch(
    "/api/v1/users/me/profile/volunteer-experience",
    data
  );
  return response.data;
};

export const addVolunteerExperienceItemApi = async (
  data: CreateVolunteerExperienceItemDto
): Promise<VolunteerExperienceItem> => {
  const response = await axiosInstance.post(
    "/api/v1/users/me/profile/volunteer-experience",
    data
  );
  return response.data;
};

export const updateVolunteerExperienceItemApi = async (
  itemId: string,
  data: UpdateVolunteerExperienceItemDto
): Promise<VolunteerExperienceItem> => {
  const response = await axiosInstance.put(
    `/api/v1/users/me/profile/volunteer-experience/${itemId}`,
    data
  );
  return response.data;
};

export const deleteVolunteerExperienceItemApi = async (
  itemId: string
): Promise<void> => {
  await axiosInstance.delete(
    `/api/v1/users/me/profile/volunteer-experience/${itemId}`
  );
};
