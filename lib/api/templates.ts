import { axiosInstance } from "./client";

export const fetchTemplates = () => axiosInstance.get("/api/v1/templates");

export const fetchTemplateById = (templateId: string) =>
  axiosInstance.get(`/api/v1/templates/${templateId}`);

export const updateTemplate = (
  templateId: string,
  data: Record<string, unknown>
) => axiosInstance.patch(`/api/v1/templates/${templateId}`, data);

export const deleteTemplate = (templateId: string) =>
  axiosInstance.delete(`/api/v1/templates/${templateId}`);

export const duplicateTemplate = (
  templateId: string,
  data?: { name?: string }
) => axiosInstance.post(`/api/v1/templates/${templateId}/duplicate`, data);
