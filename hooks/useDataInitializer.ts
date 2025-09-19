import { useEffect } from "react";
import { useCvViewStore } from "@/store/cvViewStore";

export const useDataInitializer = () => {
  const { openCvIds, fetchCvData, cvDataCache } = useCvViewStore();

  useEffect(() => {
    openCvIds.forEach((cvId) => {
      if (!cvDataCache[cvId]) {
        fetchCvData(cvId);
      }
    });
  }, [openCvIds, fetchCvData, cvDataCache]);
};
