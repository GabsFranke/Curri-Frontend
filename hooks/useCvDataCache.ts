import { useEffect } from 'react';
import { useCvViewStore } from '@/store/cvViewStore';

export const useCvDataCache = (cvId: string | null) => {
  const { cvDataCache, fetchCvData } = useCvViewStore();

  useEffect(() => {
    if (cvId && !cvDataCache[cvId]) {
      fetchCvData(cvId);
    }
  }, [cvId, cvDataCache, fetchCvData]);

  if (!cvId) {
    return { data: null, isLoading: false, error: null };
  }

  const { data, isLoading, error } = cvDataCache[cvId] || {
    data: null,
    isLoading: true,
    error: null,
  };

  return { data, isLoading, error };
};