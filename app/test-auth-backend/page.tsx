"use client";

import React, { useState } from "react";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";
import Box from "@mui/material/Box";
import { useApiClient } from "../../hooks/useApiClient"; // Adjust path if your hooks folder is elsewhere

// Define types for JSON-serializable data
type JsonPrimitive = string | number | boolean | null;
interface JsonObject {
  [key: string]: JsonValue;
}
type JsonArray = Array<JsonValue>;
type JsonValue = JsonPrimitive | JsonObject | JsonArray;

export default function TestAuthBackendPage() {
  const apiClient = useApiClient();
  const [data, setData] = useState<JsonValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleFetchProtected = async () => {
    setIsLoading(true);
    setData(null);
    setError(null);
    try {
      const response = await apiClient.fetchTestProtected();
      setData(response.data);
    } catch (e: unknown) {
      let errorMessage = "Failed to fetch protected data.";
      let errorToLog: unknown = e;

      if (typeof e === "object" && e !== null) {
        // Type assertion to allow property access, with subsequent checks for safety
        const errObj = e as {
          response?: {
            data?: { message?: string; error?: string };
            status?: number;
          };
          message?: string;
        };

        if (
          errObj.response &&
          errObj.response.data &&
          typeof errObj.response.data.message === "string" &&
          typeof errObj.response.status === "number"
        ) {
          errorMessage = `Error ${errObj.response.status}: ${errObj.response.data.message}`;
          if (typeof errObj.response.data.error === "string") {
            errorMessage += ` (${errObj.response.data.error})`;
          }
          errorToLog = errObj.response;
        } else if (typeof errObj.message === "string") {
          errorMessage = errObj.message;
          // errorToLog remains 'e' (the whole error object if it has a message property)
        }
      } else if (typeof e === "string") {
        errorMessage = e;
        // errorToLog remains 'e' (the string error)
      }
      // If none of the conditions match, errorMessage is the default, and errorToLog is the original 'e'

      setError(errorMessage);
      console.error("Error fetching protected data:", errorToLog);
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

  const theme = useTheme();

  return (
    <Box sx={{ p: 2.5 }}>
      <h1>Backend Auth Test Page</h1>
      <p>Welcome, {apiClient.user.name || apiClient.user.email || "User"}!</p>
      <button onClick={handleFetchProtected} disabled={isLoading}>
        {isLoading ? "Fetching..." : "Fetch Protected Data from Backend"}
      </button>
      {data && (
        <Box
          sx={{
            mt: 2.5,
            whiteSpace: "pre-wrap",
            ...stylePatterns.highlighted(theme),
            p: 1.25,
          }}
        >
          <h3>Data from /test/protected:</h3>
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </Box>
      )}
      {error && (
        <Box component="p" sx={{ color: "error.main", mt: 2.5 }}>
          Error: {error}
        </Box>
      )}
    </Box>
  );
}
