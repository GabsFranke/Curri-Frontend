import axios from "axios";
import { getAccessToken } from "@auth0/nextjs-auth0/client";

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL, // Use environment variable for backend URL
});

// Request interceptor to add Auth0 token
apiClient.interceptors.request.use(async (config) => {
  try {
    const { accessToken } = await getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
  } catch (error) {
    console.error("Error getting access token", error);
  }
  return config;
});

// Response interceptor for error handling (will be implemented later)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // TODO: Handle API errors (e.g., 401, 403)
    return Promise.reject(error);
  }
);

export default apiClient;

// TODO: Add specific API call functions later
