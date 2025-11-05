import { axiosInstance } from "./client";

export const fetchTestProtected = () =>
  axiosInstance.get("/api/v1/test/protected");
