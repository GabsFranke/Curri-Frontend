import { axiosInstance } from "./client";
import { UpdateCvContentPayload } from "@/store/documentEditingStore/types";
import {
  ApplicationStatus,
  ApplicationPriority,
} from "@/components/dashboard/cv-management/types";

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

/**
 * A save request. `keepalive` sends it as a fetch keepalive request, which
 * completes even when the page unloads (F5, tab closed).
 */
export interface SaveRequestOptions {
  keepalive?: boolean;
}

// "User-Agent": false stops the fetch adapter adding axios/<version>, which is not CORS safelisted and fails the preflight.
const keepaliveConfig = {
  adapter: "fetch" as const,
  fetchOptions: { keepalive: true },
  headers: { "User-Agent": false as const },
};

export const updateCvMetadata = (
  cvId: string,
  data: Record<string, unknown>,
  { keepalive = false }: SaveRequestOptions = {}
) =>
  keepalive
    ? axiosInstance.put(`/api/v1/cvs/${cvId}`, data, keepaliveConfig)
    : axiosInstance.put(`/api/v1/cvs/${cvId}`, data);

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

/** The most ids one `POST /cvs/bulk` takes. */
export const CV_BULK_LIMIT = 100;

export interface BulkCvActionRequest {
  action: BulkCvAction;
  /** 1 to `CV_BULK_LIMIT` unique CV ids. */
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
    section_order?: string[];
    template_id?: string;
    expected_updated_at?: string;
  },
  { keepalive = false }: SaveRequestOptions = {}
) =>
  keepalive
    ? axiosInstance.put(`/api/v1/cvs/${cvId}/customization`, customization, keepaliveConfig)
    : axiosInstance.put(`/api/v1/cvs/${cvId}/customization`, customization);

export const updateCvContent = (
  cvId: string,
  content: UpdateCvContentPayload,
  { keepalive = false }: SaveRequestOptions = {}
) =>
  keepalive
    ? axiosInstance.put(`/api/v1/cvs/${cvId}/content`, content, keepaliveConfig)
    : axiosInstance.put(`/api/v1/cvs/${cvId}/content`, content);

export const updateCvStatus = (cvId: string, status: string) =>
  axiosInstance.patch(`/api/v1/cvs/${cvId}/status`, { status });

/** The longest free-text instruction a line rewrite takes. */
export const REWRITE_INSTRUCTION_MAX_LENGTH = 300;

export interface RewriteCvLineRequest {
  /** The line's dotted path in the CV's content. */
  path: string;
  /** The line's text as saved; the server answers 409 when the CV holds other text there. */
  text: string;
  /** A quick choice key (shorter, stronger, more_specific, fix_grammar) or free text. */
  instruction: string;
  /** The provider of the user's selected fast model. */
  provider?: string;
}

/** Curri rewrites one line of a CV and returns the text; the CV itself is not changed. */
export const rewriteCvLine = async (cvId: string, body: RewriteCvLineRequest): Promise<string> => {
  const response = await axiosInstance.post<{ text: string }>(`/api/v1/cvs/${cvId}/rewrite-line`, body);
  return response.data.text;
};
