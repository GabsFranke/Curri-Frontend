"use client";

import React, { useState } from "react";
import {
  Box,
  Typography,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Alert,
  Skeleton,
  Snackbar,
} from "@mui/material";
import {
  Description as DescriptionIcon,
  FileOpen as FileOpenIcon,
  Download as DownloadIcon,
  Edit as EditIcon,
  Add as AddIcon,
  Send as SendIcon,
} from "@mui/icons-material";
import ApplicationCard from "./ApplicationCard";
import ApplicationForm from "./ApplicationForm";
import useSWR from "swr";
import { useRouter, usePathname } from "next/navigation";
import {
  CvApplication,
  CreateCvApplicationDto,
  UpdateCvApplicationDto,
  listApplications,
  createApplication,
  updateApplication,
  deleteApplication,
  fetchCvById,
  getCvDownloadUrl,
} from "@/lib/apiClient";
import { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { useCVManagementStore } from "@/store/cvManagementStore";

interface ApplicationDetailProps {
  cvId: string | null;
}

const ApplicationDetail: React.FC<ApplicationDetailProps> = ({ cvId }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { selectedCvId } = useCVManagementStore();
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingApplication, setEditingApplication] =
    useState<CvApplication | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [applicationToDelete, setApplicationToDelete] =
    useState<CvApplication | null>(null);

  // Snackbar state for error notifications
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarSeverity, setSnackbarSeverity] = useState<"success" | "error">(
    "success"
  );

  const showSnackbar = (
    message: string,
    severity: "success" | "error" = "success"
  ) => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setSnackbarOpen(true);
  };

  // Use selectedCvId from store if we're on the Applications tab
  const isApplicationsTab = pathname === "/dashboard/my-cvs";
  const effectiveCvId = isApplicationsTab ? selectedCvId : cvId;

  // Fetch applications when effectiveCvId is provided
  const {
    data: applications,
    error: applicationsError,
    isLoading: applicationsLoading,
    mutate: mutateApplications,
  } = useSWR<CvApplication[]>(
    effectiveCvId ? `/api/v1/cvs/${effectiveCvId}/applications` : null,
    () =>
      effectiveCvId
        ? listApplications(effectiveCvId)
        : Promise.resolve([])
  );

  // Fetch CV details
  const {
    data: cvResponse,
    error: cvError,
    isLoading: cvLoading,
    mutate: mutateCv,
  } = useSWR<{ data: CvMetadata }>(
    effectiveCvId ? `/api/v1/cvs/${effectiveCvId}` : null,
    () =>
      effectiveCvId
        ? fetchCvById(effectiveCvId)
        : Promise.resolve({ data: {} as CvMetadata })
  );

  const cv = cvResponse?.data;

  // If no CV is selected, show empty state
  if (!effectiveCvId) {
    return (
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: 4,
          bgcolor: "background.paper",
          borderRadius: 1,
        }}
      >
        <DescriptionIcon sx={{ fontSize: 64, color: "text.disabled", mb: 2 }} />
        <Typography variant="h6" color="text.secondary">
          Select a CV to view applications
        </Typography>
      </Box>
    );
  }

  // Loading state with skeletons
  if (cvLoading || applicationsLoading) {
    return (
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          bgcolor: "background.paper",
          borderRadius: 1,
          overflow: "hidden",
        }}
      >
        {/* CV Info Header Skeleton */}
        <Box
          sx={{
            p: 3,
            borderBottom: 1,
            borderColor: "divider",
            bgcolor: "background.default",
          }}
        >
          <Skeleton variant="text" width="60%" height={32} sx={{ mb: 1 }} />
          <Box sx={{ display: "flex", gap: 0.5, mb: 2 }}>
            <Skeleton variant="rectangular" width={60} height={24} />
            <Skeleton variant="rectangular" width={80} height={24} />
          </Box>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Skeleton variant="rectangular" width={120} height={32} />
            <Skeleton variant="rectangular" width={120} height={32} />
            <Skeleton variant="rectangular" width={120} height={32} />
          </Box>
        </Box>

        {/* Applications Section Skeleton */}
        <Box sx={{ flex: 1, overflow: "auto" }}>
          <Box
            sx={{
              p: 3,
              pb: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Skeleton variant="text" width={150} height={32} />
            <Skeleton variant="rectangular" width={100} height={32} />
          </Box>

          <Box sx={{ px: 3, pb: 3 }}>
            {[1, 2].map((i) => (
              <Skeleton
                key={i}
                variant="rectangular"
                height={200}
                sx={{ mb: 2, borderRadius: 1 }}
              />
            ))}
          </Box>
        </Box>
      </Box>
    );
  }

  // Error state with retry
  if (cvError || applicationsError) {
    return (
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          bgcolor: "background.paper",
          borderRadius: 1,
          p: 3,
        }}
      >
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                if (cvError) {
                  mutateCv();
                } else {
                  mutateApplications();
                }
              }}
              sx={{ fontWeight: 600 }}
            >
              Retry
            </Button>
          }
        >
          Failed to load {cvError ? "CV details" : "applications"}. Please try
          again.
        </Alert>
      </Box>
    );
  }

  const handleOpenCv = () => {
    if (effectiveCvId) {
      router.push(`/dashboard/my-cvs/${effectiveCvId}`);
    }
  };

  const handleDownloadCv = async () => {
    if (!effectiveCvId) return;
    try {
      const response = await getCvDownloadUrl(effectiveCvId);
      const downloadUrl = response.data.downloadUrl;
      window.open(downloadUrl, "_blank");
    } catch (error) {
      console.error("Failed to download CV:", error);
      showSnackbar("Failed to download CV. Please try again.", "error");
    }
  };

  const handleEditMetadata = () => {
    // This will be implemented when the metadata edit dialog is created
    console.log("Edit metadata clicked");
  };

  return (
    <Box
      sx={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.paper",
        borderRadius: 1,
        overflow: "hidden",
      }}
    >
      {/* CV Info Header */}
      <Box
        sx={{
          p: 3,
          borderBottom: 1,
          borderColor: "divider",
          bgcolor: "background.default",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, mb: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" sx={{ mb: 1, fontWeight: 600 }}>
              {cv?.cv_name || "Untitled CV"}
            </Typography>
            {cv?.version && (
              <Chip
                label={`v${cv.version}`}
                size="small"
                sx={{ mr: 1, mb: 1 }}
              />
            )}
            {cv?.tags && cv.tags.length > 0 && (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                {cv.tags.map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    variant="outlined"
                    sx={{ mb: 1 }}
                  />
                ))}
              </Box>
            )}
          </Box>
        </Box>

        {/* Quick Action Buttons */}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<FileOpenIcon />}
            onClick={handleOpenCv}
          >
            Open CV
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadIcon />}
            onClick={handleDownloadCv}
          >
            Download
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<EditIcon />}
            onClick={handleEditMetadata}
          >
            Edit Metadata
          </Button>
        </Box>
      </Box>

      {/* Applications Section */}
      <Box sx={{ flex: 1, overflow: "auto" }}>
        {/* Applications Header */}
        <Box
          sx={{
            p: 3,
            pb: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Applications ({applications?.length || 0})
          </Typography>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            onClick={() => {
              setEditingApplication(null);
              setIsFormVisible(true);
            }}
          >
            Add
          </Button>
        </Box>

        {/* Empty State for No Applications */}
        {(!applications || applications.length === 0) && !isFormVisible && (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              py: 8,
              px: 3,
            }}
          >
            <SendIcon
              sx={{ fontSize: 64, color: "text.disabled", mb: 2 }}
            />
            <Typography variant="h6" color="text.secondary" sx={{ mb: 2 }}>
              No applications yet
            </Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                setEditingApplication(null);
                setIsFormVisible(true);
              }}
            >
              Add Your First Application
            </Button>
          </Box>
        )}

        {/* Application Form (when adding new application) */}
        {isFormVisible && !editingApplication && (
          <Box sx={{ px: 3, pb: 3 }}>
            <ApplicationForm
              onSubmit={async (data) => {
                if (!effectiveCvId) return;

                // Optimistic update
                const tempApplication: CvApplication = {
                  id: `temp-${Date.now()}`,
                  cv_metadata_id: effectiveCvId,
                  company_name: data.company_name || "",
                  job_title: data.job_title || null,
                  application_date: new Date(data.application_date!),
                  status: data.status || "Applied",
                  notes: data.notes || null,
                  application_url: data.application_url || null,
                  contact_person: data.contact_person || null,
                  follow_up_date: data.follow_up_date
                    ? new Date(data.follow_up_date)
                    : null,
                  priority: data.priority || null,
                  source: data.source || null,
                  created_at: new Date(),
                  updated_at: new Date(),
                };

                mutateApplications(
                  (current) => [...(current || []), tempApplication],
                  false
                );

                try {
                  await createApplication(
                    effectiveCvId,
                    data as CreateCvApplicationDto
                  );
                  await mutateApplications();
                  setIsFormVisible(false);
                  showSnackbar("Application created successfully", "success");
                } catch (error) {
                  console.error("Failed to create application:", error);
                  // Revert optimistic update
                  await mutateApplications();
                  showSnackbar(
                    "Failed to create application. Please try again.",
                    "error"
                  );
                }
              }}
              onCancel={() => setIsFormVisible(false)}
              initialData={{
                job_title: cv?.job_title || "",
                company_name: cv?.company_name || "",
                application_url: cv?.job_post_url || "",
              }}
            />
          </Box>
        )}

        {/* Application List */}
        {applications && applications.length > 0 && (
          <Box sx={{ px: 3, pb: 3 }}>
            {applications.map((application) => {
              // Show form if this application is being edited
              if (
                isFormVisible &&
                editingApplication &&
                editingApplication.id === application.id
              ) {
                return (
                  <ApplicationForm
                    key={application.id}
                    application={editingApplication}
                    onSubmit={async (data) => {
                      if (!effectiveCvId) return;

                      // Optimistic update
                      mutateApplications(
                        (current) =>
                          current?.map((app) =>
                            app.id === editingApplication.id
                              ? {
                                  ...app,
                                  ...data,
                                  application_date: new Date(
                                    data.application_date!
                                  ),
                                  follow_up_date: data.follow_up_date
                                    ? new Date(data.follow_up_date)
                                    : null,
                                  updated_at: new Date(),
                                }
                              : app
                          ),
                        false
                      );

                      try {
                        await updateApplication(
                          effectiveCvId,
                          editingApplication.id,
                          data as UpdateCvApplicationDto
                        );
                        await mutateApplications();
                        setIsFormVisible(false);
                        setEditingApplication(null);
                        showSnackbar(
                          "Application updated successfully",
                          "success"
                        );
                      } catch (error) {
                        console.error("Failed to update application:", error);
                        // Revert optimistic update
                        await mutateApplications();
                        showSnackbar(
                          "Failed to update application. Please try again.",
                          "error"
                        );
                      }
                    }}
                    onCancel={() => {
                      setIsFormVisible(false);
                      setEditingApplication(null);
                    }}
                  />
                );
              }

              // Show card otherwise
              return (
                <ApplicationCard
                  key={application.id}
                  application={application}
                  onEdit={(app) => {
                    setEditingApplication(app);
                    setIsFormVisible(true);
                  }}
                  onDelete={(app) => {
                    setApplicationToDelete(app);
                    setDeleteDialogOpen(true);
                  }}
                />
              );
            })}
          </Box>
        )}
      </Box>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <DialogTitle>Delete Application</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete the application to{" "}
            <strong>{applicationToDelete?.company_name}</strong>? This action
            cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={async () => {
              if (!effectiveCvId || !applicationToDelete) return;

              // Optimistic update
              mutateApplications(
                (current) =>
                  current?.filter((app) => app.id !== applicationToDelete.id),
                false
              );

              try {
                await deleteApplication(effectiveCvId, applicationToDelete.id);
                await mutateApplications();
                setDeleteDialogOpen(false);
                setApplicationToDelete(null);
                showSnackbar("Application deleted successfully", "success");
              } catch (error) {
                console.error("Failed to delete application:", error);
                // Revert optimistic update
                await mutateApplications();
                showSnackbar(
                  "Failed to delete application. Please try again.",
                  "error"
                );
              }
            }}
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={4000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity={snackbarSeverity}
          sx={{ width: "100%" }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ApplicationDetail;
