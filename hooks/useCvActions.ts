import { useSWRConfig } from "swr";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { useApiClient } from "@/hooks/useApiClient";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import { isApplicationsKey } from "@/hooks/useApplications";
import { cvPhotoKey } from "@/lib/api/users";
import {
  MY_CVS_PATH,
  cvPath,
} from "@/components/dashboard/cv-management/cvRoutes";

const PHOTO_REQUIRED = "PHOTO_REQUIRED";
const CHANGED_DURING_EXPORT = "CV_CHANGED_DURING_EXPORT";

/**
 * The code of a refusal. The backend's exception filter wraps the body, and the
 * axios interceptor keeps it in `errorData`: `{ message: { message, code } }`.
 */
const refusalBody = (error: unknown): { message?: unknown; code?: unknown } | null => {
  const body = (error as { errorData?: { message?: unknown } } | null)?.errorData?.message;
  return typeof body === "object" && body !== null ? body : null;
};

/** The server refused to finalize because the template has a photo spot and the user has no photo. */
export const isPhotoRequired = (error: unknown): boolean => refusalBody(error)?.code === PHOTO_REQUIRED;

export interface FinalizeOptions {
  /** The caller asks for the photo itself (the workspace's confirm), so no snackbar says it. */
  photoPrompt?: boolean;
}

export const useCvActions = () => {
  const { mutate } = useSWRConfig();
  const router = useRouter();
  const pathname = usePathname();
  const { showSnackbar } = useSnackbar();
  const { closeCvTab } = useCvViewStore();
  const { setActiveDocument, clearActiveDocument } = useActiveDocumentStore();
  const apiClient = useApiClient();

  const revalidateCvs = () => {
    mutate(CV_LIST_KEY);
  };

  // Closes the removed CV's tab. Only when the removed CV is the active
  // document does the active document move to the next tab (or clear); a
  // template or another CV being edited stays as it is. It navigates only
  // when the user is looking at the removed CV; from the gallery, the CV
  // List panel or the Applications page they stay put. It runs after the
  // request, so it reads the active document now, not from the render.
  const handleCvRemoval = async (cvId: string) => {
    const nextCvId = closeCvTab(cvId);
    const viewingRemovedCv = pathname === cvPath(cvId);
    const { activeDocument } = useActiveDocumentStore.getState();
    const removedIsActive =
      activeDocument?.type === "cv" && activeDocument.id === cvId;

    if (removedIsActive) {
      if (nextCvId) setActiveDocument(nextCvId, "cv");
      else clearActiveDocument();
    }
    if (viewingRemovedCv) {
      router.push(nextCvId ? cvPath(nextCvId) : MY_CVS_PATH);
    }
  };

  const toggleFavorite = async (cvId: string, isFavorite: boolean) => {
    try {
      await apiClient.updateCvMetadata(cvId, {
        is_favorite: !isFavorite,
      });
      showSnackbar(
        `CV ${!isFavorite ? "added to" : "removed from"} favorites`,
        "success"
      );
      revalidateCvs();
      mutate(`/api/v1/cvs/${cvId}/view`);
    } catch (_error) {
      showSnackbar("Failed to update favorite status", "error");
    }
  };

  const duplicateCv = async (cvId: string) => {
    try {
      await apiClient.duplicateCv(cvId);
      showSnackbar("CV duplicated successfully", "success");
      revalidateCvs();
    } catch (_error) {
      showSnackbar("Failed to duplicate CV", "error");
    }
  };

  const archiveCv = async (cvId: string) => {
    try {
      await apiClient.archiveCv(cvId);
      showSnackbar("CV archived successfully", "success");
      await handleCvRemoval(cvId);
      revalidateCvs();
    } catch (_error) {
      showSnackbar("Failed to archive CV", "error");
    }
  };

  const deleteCv = async (cvId: string) => {
    try {
      await apiClient.deleteCv(cvId);
      showSnackbar("CV deleted successfully", "success");
      await handleCvRemoval(cvId);
      
      // Clear selected CV in management store if it was the deleted one
      const { selectedCvId, setSelectedCv } = useCVManagementStore.getState();
      if (selectedCvId === cvId) {
        setSelectedCv(null);
      }
      
      revalidateCvs();
      // Its applications stay, without a CV.
      mutate(isApplicationsKey);
    } catch (_error) {
      showSnackbar("Failed to delete CV", "error");
    }
  };

  const finalizeCv = async (cvId: string, { photoPrompt = false }: FinalizeOptions = {}) => {
    try {
      const response = await apiClient.finalizeCvPdf(cvId);
      showSnackbar("PDF generated successfully", "success");
      revalidateCvs(); // Revalidate the CV list
      mutate(`/api/v1/cvs/${cvId}/view`); // Revalidate the specific CV's data
      mutate(cvPhotoKey(cvId)); // The export pinned the profile photo to this CV
      return response;
    } catch (error) {
      const body = refusalBody(error);
      if (body?.code === CHANGED_DURING_EXPORT && typeof body.message === "string") showSnackbar(body.message, "warning");
      else if (!isPhotoRequired(error)) showSnackbar("Failed to finalize CV", "error");
      else if (!photoPrompt) showSnackbar(error instanceof Error ? error.message : "Add your photo to export this CV.", "warning");
      throw error;
    }
  };

  const setCvStatus = async (cvId: string, status: string) => {
    try {
      await apiClient.updateCvStatus(cvId, status);
      revalidateCvs();
      mutate(`/api/v1/cvs/${cvId}/view`);
    } catch (_error) {
      showSnackbar("Failed to update CV status", "error");
      throw _error;
    }
  };

  const downloadCv = async (cvId: string) => {
    try {
      const response = await apiClient.getCvDownloadUrl(cvId);
      const downloadUrl = response.data.downloadUrl;

      // Direct download using signed URL (no CORS needed)
      // Extract filename from URL for the download attribute
      const urlParts = downloadUrl.split("/");
      const fileNameWithParams = urlParts[urlParts.length - 1];
      const fileName = fileNameWithParams.split("?")[0]; // Remove query params
      const decodedFileName = decodeURIComponent(fileName);

      // Create a temporary link and trigger download
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = decodedFileName;
      link.target = "_blank"; // Open in new tab as fallback
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (_error) {
      showSnackbar("Failed to download CV", "error");
    }
  };

  return {
    toggleFavorite,
    duplicateCv,
    archiveCv,
    deleteCv,
    finalizeCv,
    downloadCv,
    setCvStatus,
  };
};
