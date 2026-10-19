import { axiosInstance } from "./client";
import { UpdateCvContentPayload } from "@/store/documentEditingStore/types";
import {
  ApplicationStatus,
  ApplicationPriority,
} from "@/components/dashboard/cv-management/types";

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

/** What `POST /cvs/bulk` does to each CV. Restore returns a CV to its status before archiving (DRAFT if unknown). */
export type BulkCvAction =
  | "delete"
  | "archive"
  | "restore"
  | "favorite"
  | "unfavorite"
  | "add_tags"
  | "remove_tags";

export interface BulkCvActionRequest {
  action: BulkCvAction;
  /** 1 to 100 unique CV ids. */
  ids: string[];
  /** Required (1 to 20) for add_tags and remove_tags, rejected otherwise. */
  tags?: string[];
}

/** `not_found` covers ids that are not the caller's CVs; `tag_limit`: the CV would hold more than 30 tags. */
export type BulkCvFailureReason = "not_found" | "error" | "tag_limit";

export interface BulkCvActionResponse {
  succeeded: string[];
  failed: { id: string; reason: BulkCvFailureReason }[];
}

/** One request for many CVs; no-ops (e.g. archiving an archived CV) count as succeeded. */
export const bulkCvAction = async (
  action: BulkCvAction,
  ids: string[],
  tags?: string[]
): Promise<BulkCvActionResponse> => {
  const body: BulkCvActionRequest = { action, ids, ...(tags ? { tags } : {}) };
  const response = await axiosInstance.post("/api/v1/cvs/bulk", body);
  return response.data;
};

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
