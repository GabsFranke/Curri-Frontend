import axios from "axios";

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL, // Use environment variable for backend URL
});

// Request interceptor to add Auth0 token (will be implemented later)
apiClient.interceptors.request.use(async (config) => {
  // TODO: Get Auth0 access token and add to Authorization header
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
