import { axiosInstance } from "./client";
import { UpdateCvContentPayload } from "@/store/documentEditingStore/types";
import {
  ApplicationStatus,
  ApplicationPriority,
} from "@/components/dashboard/cv-management/types";
import { ResolvedCvContent } from "@/components/dashboard/cv-view/types/cv.types";

export interface CvApplication {
  id: string;
  cv_metadata_id: string;
  company_name: string;
  job_title?: string | null;
  application_date: Date;
  status: string;
  notes?: string | null;
  application_url?: string | null;
  contact_person?: string | null;
  follow_up_date?: Date | null;
  priority?: string | null;
  source?: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCvApplicationDto {
  company_name: string;
  job_title?: string;
  application_date: string;
  status?: ApplicationStatus;
  notes?: string;
  application_url?: string;
  contact_person?: string;
  follow_up_date?: string;
  priority?: ApplicationPriority;
  source?: string;
}

export interface UpdateCvApplicationDto {
  company_name?: string;
  job_title?: string;
  application_date?: string;
  status?: ApplicationStatus;
  notes?: string;
  application_url?: string;
  contact_person?: string;
  follow_up_date?: string;
  priority?: ApplicationPriority;
  source?: string;
}

export const fetchCvs = (params?: Record<string, unknown>) =>
  axiosInstance.get("/api/v1/cvs", { params });

export const fetchCvById = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}`);

export const fetchCvWithTemplate = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}/view`);

export const fetchResolvedCvContent = (cvId: string) =>
  axiosInstance.get<ResolvedCvContent>(`/api/v1/cvs/${cvId}/resolved`);

export const fetchCvStructureData = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}/structure-data`);

export const finalizeCvPdf = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/finalize-pdf`, {});

export const getCvDownloadUrl = (cvId: string) =>
  axiosInstance.get(`/api/v1/cvs/${cvId}/download-url`);

export const updateCvMetadata = (cvId: string, data: Record<string, unknown>) =>
  axiosInstance.put(`/api/v1/cvs/${cvId}`, data);

export const patchCvMetadata = async (
  cvId: string,
  data: Partial<{
    cv_name?: string;
    is_favorite?: boolean;
    template_id?: string;
    tags?: string[];
    version?: string;
    notes?: string;
    job_description?: string;
    job_title?: string;
    company_name?: string;
    job_post_url?: string;
  }>
) => {
  const response = await axiosInstance.patch(`/api/v1/cvs/${cvId}`, data);
  return response.data;
};

export const deleteCv = (cvId: string) =>
  axiosInstance.delete(`/api/v1/cvs/${cvId}`);

export const archiveCv = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/archive`);

export const duplicateCv = (cvId: string) =>
  axiosInstance.post(`/api/v1/cvs/${cvId}/duplicate`);

export const updateCvCustomization = (
  cvId: string,
  customization: {
    style_overrides?: Record<string, unknown>;
    section_visibility?: Record<string, boolean>;
    template_id?: string;
  }
) => axiosInstance.put(`/api/v1/cvs/${cvId}/customization`, customization);

export const updateCvContent = (
  cvId: string,
  content: UpdateCvContentPayload
) => {
  return axiosInstance.put(`/api/v1/cvs/${cvId}/content`, content);
};

export const updateCvOverrides = (
  cvId: string,
  data: {
    canonical_id: string;
    section_type: string;
    override_data: Record<string, unknown>;
    created_by: 'agent' | 'user';
  }
) => {
  return axiosInstance.patch(`/api/v1/cvs/${cvId}/overrides`, data);
};

export const deleteAllCvOverrides = (cvId: string) => {
  return axiosInstance.delete(`/api/v1/cvs/${cvId}/overrides`);
};

export const deleteCvItemOverride = (cvId: string, canonicalId: string) => {
  return axiosInstance.delete(`/api/v1/cvs/${cvId}/overrides/${canonicalId}`);
};

export const deleteCvSectionOverrides = (cvId: string, sectionType: string) => {
  return axiosInstance.delete(`/api/v1/cvs/${cvId}/overrides/section/${sectionType}`);
};

export const createCvFromProfile = (data: {
  cv_name: string;
  template_id: string;
  job_description?: string;
  job_title?: string;
  company_name?: string;
  job_post_url?: string;
  chat_session_id?: string;
}) => {
  return axiosInstance.post('/api/v1/cvs/create-from-profile', data);
};

export const updateCvStructure = (
  cvId: string,
  data: {
    section_visibility?: Record<string, boolean>;
    item_visibility?: Record<string, boolean>;
    field_visibility?: Record<string, Record<string, boolean>>;
    section_order?: string[];
    item_order?: Record<string, Record<string, number>>;
  }
) => {
  return axiosInstance.patch(`/api/v1/cvs/${cvId}/structure`, data);
};

export const updateCvStatus = (cvId: string, status: string) =>
  axiosInstance.patch(`/api/v1/cvs/${cvId}/status`, { status });

// CV Application API functions
export const createApplication = async (
  cvId: string,
  data: CreateCvApplicationDto
): Promise<CvApplication> => {
  const response = await axiosInstance.post(
    `/api/v1/cvs/${cvId}/applications`,
    data
  );
  return response.data;
};

export const listApplications = async (
  cvId: string
): Promise<CvApplication[]> => {
  const response = await axiosInstance.get(`/api/v1/cvs/${cvId}/applications`);
  return response.data;
};

export const updateApplication = async (
  cvId: string,
  applicationId: string,
  data: UpdateCvApplicationDto
): Promise<CvApplication> => {
  const response = await axiosInstance.patch(
    `/api/v1/cvs/${cvId}/applications/${applicationId}`,
    data
  );
  return response.data;
};

export const deleteApplication = async (
  cvId: string,
  applicationId: string
): Promise<void> => {
  await axiosInstance.delete(
    `/api/v1/cvs/${cvId}/applications/${applicationId}`
  );
};
