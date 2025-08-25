import { useSWRConfig } from "swr";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvViewStore } from "@/store/cvViewStore";
import { useApiClient } from "@/hooks/useApiClient";

export const useCvActions = () => {
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const { closeCvTab } = useCvViewStore();
  const apiClient = useApiClient();

  const revalidateCvs = () => {
    mutate("/api/v1/cvs?page=1&limit=100");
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
      closeCvTab(cvId);
      revalidateCvs();
    } catch (_error) {
      showSnackbar("Failed to archive CV", "error");
    }
  };

  const deleteCv = async (cvId: string) => {
    try {
      await apiClient.deleteCv(cvId);
      showSnackbar("CV deleted successfully", "success");
      closeCvTab(cvId);
      revalidateCvs();
    } catch (_error) {
      showSnackbar("Failed to delete CV", "error");
    }
  };

  const finalizeCv = async (cvId: string) => {
    try {
      const response = await apiClient.finalizeCvPdf(cvId);
      showSnackbar("CV finalized successfully", "success");
      revalidateCvs(); // Revalidate the CV list
      return response;
    } catch (error) {
      showSnackbar("Failed to finalize CV", "error");
      throw error;
    }
  };

  const downloadCv = async (cvId: string) => {
    try {
      const response = await apiClient.getCvDownloadUrl(cvId);
      window.open(response.data.url, "_blank");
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
  };
};
