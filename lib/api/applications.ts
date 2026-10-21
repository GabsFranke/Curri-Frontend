import { axiosInstance } from "./client";
import type {
  ApplicationPriority,
  ApplicationStage,
  ApplicationStatus,
} from "@/components/dashboard/cv-management/types";
import type { MatchTier } from "@/types/jobs.types";
import type { CreateCvApplicationDto, UpdateCvApplicationDto } from "./cv";

/**
 * The user's job applications (`/applications`): an application belongs to
 * the user and may name the CV it was sent with.
 */
export const APPLICATIONS_API = "/api/v1/applications";

/** The CV an application was sent with. */
export interface ApplicationCv {
  id: string;
  cv_name: string | null;
}

/** One application (`ApplicationWithCv`); dates are ISO strings. */
export interface Application {
  id: string;
  auth0_user_id: string;
  /** Null when sent without a CV, or when its CV was deleted. */
  cv_metadata_id: string | null;
  /** The Jobs For You posting it was made from (one application per posting); null otherwise. */
  posting_id: string | null;
  company_name: string;
  job_title: string | null;
  application_date: string;
  status: ApplicationStatus;
  /** The last open stage it had (`nextApplicationStage`): where a closed one closed. */
  stage: ApplicationStage;
  notes: string | null;
  application_url: string | null;
  contact_person: string | null;
  follow_up_date: string | null;
  priority: ApplicationPriority | null;
  source: string | null;
  created_at: string;
  updated_at: string;
  cv: ApplicationCv | null;
}

/** One status change; the first event of an application has no `from_status`. */
export interface ApplicationEvent {
  id: string;
  from_status: ApplicationStatus | null;
  to_status: ApplicationStatus;
  created_at: string;
}

/** `GET /applications/:id`: the application and its status history, oldest first. */
export interface ApplicationDetail extends Application {
  events: ApplicationEvent[];
}

type NewApplicationFields = Omit<CreateCvApplicationDto, "company_name"> & {
  /** The CV it was sent with (one of the caller's CVs, else 404). */
  cv_id?: string;
};

/**
 * `POST /applications`: `company_name` is required unless `posting_id`
 * names a Jobs For You posting, whose company, job title and URL the
 * server then uses for the ones left out (source `jobs-for-you`).
 */
export type CreateApplicationRequest = NewApplicationFields &
  ({ company_name: string; posting_id?: string } | { company_name?: string; posting_id: string });

/** The optional fields the server clears when sent as null. */
type ClearableField =
  | "job_title"
  | "notes"
  | "application_url"
  | "contact_person"
  | "follow_up_date"
  | "priority"
  | "source";

export interface UpdateApplicationRequest extends Omit<UpdateCvApplicationDto, ClearableField> {
  job_title?: string | null;
  notes?: string | null;
  application_url?: string | null;
  contact_person?: string | null;
  follow_up_date?: string | null;
  priority?: ApplicationPriority | null;
  source?: string | null;
  /** Another CV, or null to remove the CV; left out keeps the current one. */
  cv_id?: string | null;
}

const applicationPath = (id: string) =>
  `${APPLICATIONS_API}/${encodeURIComponent(id)}`;

/** Every application of the user, newest `application_date` first (not paginated). */
export const listApplications = async (): Promise<Application[]> => {
  const response = await axiosInstance.get(APPLICATIONS_API);
  return response.data;
};

export const getApplication = async (
  id: string
): Promise<ApplicationDetail> => {
  const response = await axiosInstance.get(applicationPath(id));
  return response.data;
};

/** `POST /applications` answered: the application, and whether this request made it. */
export interface CreateApplicationResult {
  application: Application;
  /** Made now (201); false for the application the posting already had (200). */
  created: boolean;
}

/**
 * Records the first event and the stage too; with a CV, raises its
 * `application_count`. With `posting_id` it also marks the job applied, and
 * when the user already has an application for that posting the server
 * returns that one unchanged (200).
 */
export const createApplication = async (
  data: CreateApplicationRequest
): Promise<CreateApplicationResult> => {
  const response = await axiosInstance.post(APPLICATIONS_API, data);
  return { application: response.data, created: response.status === 201 };
};

/** A status change records an event and the new stage; a CV change moves the CVs' counts. */
export const updateApplication = async (
  id: string,
  data: UpdateApplicationRequest
): Promise<Application> => {
  const response = await axiosInstance.patch(applicationPath(id), data);
  return response.data;
};

export const deleteApplication = async (id: string): Promise<void> => {
  await axiosInstance.delete(applicationPath(id));
};

/** `POST /applications/bulk`: 1 to 100 unique ids, moved to one status or deleted. */
export type BulkApplicationsRequest =
  | { action: "move"; ids: string[]; status: ApplicationStatus }
  | { action: "delete"; ids: string[] };

/** `not_found` covers ids that are not the caller's applications. */
export type BulkApplicationsFailureReason = "not_found" | "error";

export interface BulkApplicationsResponse {
  succeeded: string[];
  failed: { id: string; reason: BulkApplicationsFailureReason }[];
  /** The moved applications as saved (empty for a delete). */
  applications: Application[];
}

/**
 * Each id on its own, with the rules of PATCH and DELETE: a failure of one
 * never undoes another, and a move to the status it has succeeds.
 */
export const bulkApplications = async (
  request: BulkApplicationsRequest
): Promise<BulkApplicationsResponse> => {
  const response = await axiosInstance.post(`${APPLICATIONS_API}/bulk`, request);
  return response.data;
};

/** `GET /applications/saved-jobs`. */
export const SAVED_JOBS_API = `${APPLICATIONS_API}/saved-jobs`;

/** A job saved in Jobs For You and not applied to yet (no application, not hidden). */
export interface SavedJob {
  posting_id: string;
  title: string;
  company: string;
  location: string;
  is_remote: boolean;
  url: string;
  /** ISO timestamp. */
  saved_at: string;
  match_tier: MatchTier | null;
  match_overall: number | null;
  /** The CV tailored for this job, while it exists. */
  tailored_cv_id: string | null;
}

/** The saved jobs not applied to yet, newest saved first (at most 200). */
export const listSavedJobs = async (): Promise<SavedJob[]> => {
  const response = await axiosInstance.get(SAVED_JOBS_API);
  return response.data;
};
