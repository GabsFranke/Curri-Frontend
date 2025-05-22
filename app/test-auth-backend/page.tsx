"use client";

import React, { useState } from "react";
import { useApiClient } from "../../hooks/useApiClient"; // Adjust path if your hooks folder is elsewhere

export default function TestAuthBackendPage() {
  const apiClient = useApiClient();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleFetchProtected = async () => {
    setIsLoading(true);
    setData(null);
    setError(null);
    try {
      const response = await apiClient.fetchTestProtected();
      setData(response.data);
    } catch (err: any) {
      let errorMessage = "Failed to fetch protected data.";
      if (err.response && err.response.data && err.response.data.message) {
        errorMessage = `Error ${err.response.status}: ${err.response.data.message}`;
        if (err.response.data.error) {
          errorMessage += ` (${err.response.data.error})`;
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      setError(errorMessage);
      console.error("Error fetching protected data:", err.response || err);
    } finally {
      setIsLoading(false);
    }
  };

  // Display loading state from the apiClient hook itself (related to auth)
  if (apiClient.isAuthLoading) {
    return <div>Loading authentication status...</div>;
  }

  // Display auth error from the apiClient hook
  if (apiClient.authError) {
    return (
      <div>Error during authentication: {apiClient.authError.message}</div>
    );
  }

  // If not authenticated (user object is not available after auth loading is done)
  if (!apiClient.user) {
    return (
      <div>
        <h1>Backend Auth Test Page</h1>
        <p>Please log in to test the protected backend endpoint.</p>
        {/* You would typically have a login button from AuthButtons or similar here */}
        {/* For simplicity, assuming AuthButtons is in the main layout */}
      </div>
    );
  }

  return (
    <div style={{ padding: "20px" }}>
      <h1>Backend Auth Test Page</h1>
      <p>Welcome, {apiClient.user.name || apiClient.user.email || "User"}!</p>
      <button onClick={handleFetchProtected} disabled={isLoading}>
        {isLoading ? "Fetching..." : "Fetch Protected Data from Backend"}
      </button>
      {data && (
        <div
          style={{
            marginTop: "20px",
            whiteSpace: "pre-wrap",
            background: "#f0f0f0",
            padding: "10px",
          }}
        >
          <h3>Data from /test/protected:</h3>
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </div>
      )}
      {error && (
        <p style={{ color: "red", marginTop: "20px" }}>Error: {error}</p>
      )}
    </div>
  );
}
