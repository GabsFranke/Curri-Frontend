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
  Add as AddIcon,
  Send as SendIcon,
  ExpandMore as ExpandMoreIcon,
  CheckCircleOutline as FinalizeIcon,
} from "@mui/icons-material";
import { Tooltip, IconButton, Collapse, CircularProgress } from "@mui/material";
import ApplicationCard from "./ApplicationCard";
import ApplicationForm from "./ApplicationForm";
import EditableField from "./EditableField";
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
  patchCvMetadata,
} from "@/lib/apiClient";
import {
  CvMetadata,
  CvStatus,
} from "@/components/dashboard/cv-view/types/cv.types";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { useCvActions } from "@/hooks/useCvActions";

interface ApplicationDetailProps {
  cvId: string | null;
}

const ApplicationDetail: React.FC<ApplicationDetailProps> = ({ cvId }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { selectedCvId } = useCVManagementStore();
  const { downloadCv, finalizeCv } = useCvActions();
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingApplication, setEditingApplication] =
    useState<CvApplication | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [applicationToDelete, setApplicationToDelete] =
    useState<CvApplication | null>(null);
  const [metadataExpanded, setMetadataExpanded] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);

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
      effectiveCvId ? listApplications(effectiveCvId) : Promise.resolve([])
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

  const handleFinalizeCv = async () => {
    if (!effectiveCvId) return;

    setIsFinalizing(true);
    try {
      await finalizeCv(effectiveCvId);
      // Revalidate CV data to get updated status
      await mutateCv();
    } catch (error) {
      console.error("Failed to finalize CV:", error);
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleDownloadCv = async () => {
    if (!effectiveCvId) return;

    // Check if CV is finalized before allowing download
    if (cv?.status !== CvStatus.FINALIZED) {
      showSnackbar("CV must be finalized before downloading", "error");
      return;
    }

    await downloadCv(effectiveCvId);
  };

  const handleUpdateField = async (field: string, value: string) => {
    if (!effectiveCvId || !cv) return;

    // Optimistic update
    const optimisticData = {
      data: {
        ...cv,
        [field]: value || null,
      },
    };

    mutateCv(optimisticData, false);

    try {
      const updateData = { [field]: value || null };
      await patchCvMetadata(effectiveCvId, updateData);

      // Revalidate to ensure consistency
      await mutateCv();

      // Note: Chat context is now managed separately via chatContextStore
      // Users can add CV to chat context using the "Add to Chat" button

      showSnackbar(
        `${field.replace(/_/g, " ")} updated successfully`,
        "success"
      );
    } catch (error) {
      console.error(`Failed to update ${field}:`, error);
      // Revert optimistic update
      await mutateCv();
      showSnackbar(
        `Failed to update ${field.replace(/_/g, " ")}. Please try again.`,
        "error"
      );
      throw error;
    }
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
          borderBottom: 1,
          borderColor: "divider",
          bgcolor: "background.default",
        }}
      >
        {/* Header with CV Name and Actions */}
        <Box
          sx={{
            px: 4,
            pt: 2,
            pb: 1.5,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 2,
            flexWrap: "wrap",
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <EditableField
              label="CV Name"
              value={cv?.cv_name || ""}
              onSave={(value) => handleUpdateField("cv_name", value)}
              placeholder="Enter CV name..."
              variant="h6"
              emptyText="Untitled CV"
            />
          </Box>
          <Box sx={{ display: "flex", gap: 0.5, flexShrink: 0, pt: 0.5 }}>
            <Tooltip title="Open CV">
              <IconButton
                size="small"
                onClick={handleOpenCv}
                sx={{
                  border: 1,
                  borderColor: "divider",
                  "&:hover": { borderColor: "primary.main" },
                }}
              >
                <FileOpenIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>

            {/* Show Finalize button if not finalized, Download button if finalized */}
            {cv?.status !== CvStatus.FINALIZED ? (
              <Tooltip title="Finalize & Generate PDF">
                <IconButton
                  size="small"
                  onClick={handleFinalizeCv}
                  disabled={isFinalizing}
                  sx={{
                    border: 1,
                    borderColor: "divider",
                    "&:hover": { borderColor: "primary.main" },
                    "&.Mui-disabled": {
                      borderColor: "divider",
                      opacity: 0.5,
                    },
                  }}
                >
                  {isFinalizing ? (
                    <CircularProgress size={18} />
                  ) : (
                    <FinalizeIcon sx={{ fontSize: 18 }} />
                  )}
                </IconButton>
              </Tooltip>
            ) : (
              <Tooltip title="Download PDF">
                <IconButton
                  size="small"
                  onClick={handleDownloadCv}
                  sx={{
                    border: 1,
                    borderColor: "divider",
                    "&:hover": { borderColor: "primary.main" },
                  }}
                >
                  <DownloadIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Box>

        {/* Expand/Collapse Button - Bottom Center */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            borderTop: 1,
            borderColor: "divider",
            bgcolor: "action.hover",
          }}
        >
          <Button
            onClick={() => setMetadataExpanded(!metadataExpanded)}
            size="small"
            endIcon={
              <ExpandMoreIcon
                sx={{
                  transition: "transform 0.2s ease-in-out",
                  transform: metadataExpanded
                    ? "rotate(180deg)"
                    : "rotate(0deg)",
                }}
              />
            }
            sx={{
              py: 0.75,
              px: 2,
              borderRadius: 0,
              color: "text.secondary",
              fontSize: "0.75rem",
              fontWeight: 600,
              textTransform: "none",
              "&:hover": {
                bgcolor: "action.selected",
                color: "primary.main",
              },
            }}
          >
            {metadataExpanded ? "Hide Details" : "Show Details"}
          </Button>
        </Box>

        {/* Job Details Section - Collapsible */}
        <Collapse in={metadataExpanded} timeout={300}>
          <Box
            sx={{
              px: 4,
              py: 2,
              bgcolor: "background.paper",
              borderTop: 1,
              borderColor: "divider",
            }}
          >
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                gap: 0,
                "& > *": {
                  borderBottom: 1,
                  borderColor: "divider",
                  "&:last-child": {
                    borderBottom: 0,
                  },
                },
              }}
            >
              <Box
                sx={{
                  pr: { xs: 0, md: 1 },
                }}
              >
                <EditableField
                  label="Job Title"
                  value={cv?.job_title || ""}
                  onSave={(value) => handleUpdateField("job_title", value)}
                  placeholder="e.g., Senior Software Engineer"
                  emptyText="No job title"
                />
              </Box>
              <Box sx={{ pl: { xs: 0, md: 1 } }}>
                <EditableField
                  label="Company Name"
                  value={cv?.company_name || ""}
                  onSave={(value) => handleUpdateField("company_name", value)}
                  placeholder="e.g., Acme Corp"
                  emptyText="No company"
                />
              </Box>
              <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
                <EditableField
                  label="Job Post URL"
                  value={cv?.job_post_url || ""}
                  onSave={(value) => handleUpdateField("job_post_url", value)}
                  placeholder="https://..."
                  emptyText="No URL"
                  isUrl={true}
                />
              </Box>
              <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
                <EditableField
                  label="Job Description"
                  value={cv?.job_description || ""}
                  onSave={(value) =>
                    handleUpdateField("job_description", value)
                  }
                  placeholder="Paste the job description here..."
                  multiline
                  rows={3}
                  emptyText="No job description"
                />
              </Box>
            </Box>

            {/* Tags Display */}
            {cv?.tags && cv.tags.length > 0 && (
              <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    mb: 1,
                    display: "block",
                    fontWeight: 600,
                    fontSize: "0.65rem",
                    textTransform: "uppercase",
                    letterSpacing: 0.5,
                  }}
                >
                  Tags
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                  {cv.tags.map((tag) => (
                    <Chip
                      key={tag}
                      label={tag}
                      size="small"
                      variant="outlined"
                      sx={{ height: 22, fontSize: "0.7rem" }}
                    />
                  ))}
                </Box>
              </Box>
            )}
          </Box>
        </Collapse>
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
            <SendIcon sx={{ fontSize: 64, color: "text.disabled", mb: 2 }} />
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
