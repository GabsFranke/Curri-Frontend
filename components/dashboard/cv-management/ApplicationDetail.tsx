"use client";

import React, { useState, useEffect, useId } from "react";
import {
  Box,
  Typography,
  Button,
  Card,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Alert,
  Skeleton,
  Snackbar,
  Collapse,
  CircularProgress,
} from "@mui/material";
import {
  DescriptionOutlined as DescriptionIcon,
  FileOpenOutlined as FileOpenIcon,
  FileDownloadOutlined as DownloadIcon,
  Add as AddIcon,
  SendOutlined as SendIcon,
  ExpandMore as ExpandMoreIcon,
  CheckCircleOutline as FinalizeIcon,
  SwapHoriz as ChangeIcon,
  LocalOfferOutlined as TagIcon,
} from "@mui/icons-material";
import ApplicationCard, { focusRingSx } from "./ApplicationCard";
import ApplicationForm from "./ApplicationForm";
import EditableField from "./EditableField";
import CVPagePreview from "../cv-gallery/CVPagePreview";
import { GALLERY_BOTTOM_PADDING } from "../cv-gallery/CVBulkActionBar";
import { STATUS_LABELS } from "../cv-gallery/groupCvs";
import { toolbarButtonSx } from "../views/jobs-for-you/components/SortMenuButton";
import { CountBadge } from "../views/jobs-for-you/components/FilterPill";
import { useRouter, usePathname } from "next/navigation";
import type {
  CvApplication,
  CreateCvApplicationDto,
  UpdateCvApplicationDto,
} from "@/lib/api/cv";
import { CvStatus } from "@/components/dashboard/cv-view/types/cv.types";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { usePanelStore } from "@/store/panelStore";
import { useCvActions } from "@/hooks/useCvActions";
import { useApplicationDetail } from "@/hooks/useApplicationDetail";
import { APPLICATIONS_PATH, cvPath } from "./cvRoutes";

/** Clear of the bottom navigation and the chat button, as the gallery; the page's own padding on desktop. */
const PAGE_BOTTOM_PADDING = { ...GALLERY_BOTTOM_PADDING, lg: 4 };

/** The CV's status as a coloured dot before its name. */
const STATUS_DOT_COLORS: Record<CvStatus, string> = {
  [CvStatus.FINALIZED]: "success.main",
  [CvStatus.PREVIEW_READY]: "info.main",
  [CvStatus.DRAFT]: "warning.main",
  [CvStatus.ERROR]: "error.main",
  [CvStatus.ARCHIVED]: "text.disabled",
};

/** A box with a dashed border around an empty state. */
const emptyStateSx = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  py: 6,
  px: 3,
  border: "1px dashed",
  borderColor: "divider",
  borderRadius: 1,
} as const;

/** The CV's actions: labeled outlined buttons, as the Jobs For You toolbar. */
const actionButtonSx = [toolbarButtonSx, focusRingSx];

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
  const detailsId = useId();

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

  // Use selectedCvId from store if we're on the Applications page
  const isApplicationsTab = pathname === APPLICATIONS_PATH;
  const effectiveCvId = isApplicationsTab ? selectedCvId : cvId;
  const { setSelectedCv } = useCVManagementStore();

  // Use the new hook for all data fetching and mutations
  const {
    cv,
    cvError,
    cvLoading,
    applications,
    applicationsError,
    applicationsLoading,
    updateCvMetadata,
    createApplication: createApplicationAction,
    updateApplication: updateApplicationAction,
    deleteApplication: deleteApplicationAction,
    refreshApplications: mutateApplications,
    refreshCv: mutateCv,
  } = useApplicationDetail(effectiveCvId);

  // If CV fetch returns 404, it means the CV was deleted - clear selection
  useEffect(() => {
    if (cvError && effectiveCvId) {
      // Check if it's a 404 error (CV not found)
      const is404 = cvError.message?.includes("404") || cvError.message?.includes("not found");
      if (is404 && isApplicationsTab) {
        // Clear the selected CV to prevent continuous retries
        setSelectedCv(null);
      }
    }
  }, [cvError, effectiveCvId, isApplicationsTab, setSelectedCv]);

  /** The page: a scrolling column like Jobs For You's, its title over every state. */
  const renderPage = (content: React.ReactNode) => (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        overflow: "auto",
        bgcolor: "background.default",
      }}
    >
      <Box
        sx={{
          maxWidth: 1000,
          mx: "auto",
          px: { xs: 2, sm: 3, md: 4 },
          pt: { xs: 2, sm: 3, md: 4 },
          pb: PAGE_BOTTOM_PADDING,
        }}
      >
        <Box sx={{ mb: 3 }}>
          <Typography variant="h4" component="h1" fontWeight={600} gutterBottom>
            Applications
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Where you sent each CV and how each application is going.
          </Typography>
        </Box>
        {content}
      </Box>
    </Box>
  );

  // If no CV is selected, show empty state
  if (!effectiveCvId) {
    return renderPage(
      <Box sx={emptyStateSx}>
        <DescriptionIcon sx={{ fontSize: 48, color: "text.disabled", mb: 1.5 }} />
        <Typography variant="h6" component="h2" color="text.secondary">
          Select a CV to view applications
        </Typography>
        <Button
          variant="outlined"
          sx={{ mt: 2, ...focusRingSx }}
          onClick={() => usePanelStore.getState().setActivePanel("cv-lists")}
        >
          Open CV List
        </Button>
      </Box>
    );
  }

  // Loading state with skeletons
  if (cvLoading || applicationsLoading) {
    return renderPage(
      <>
        {/* CV card skeleton */}
        <Card variant="outlined" sx={{ p: 2, mb: 4, display: "flex", gap: 2 }}>
          <Skeleton
            variant="rectangular"
            sx={{
              width: { xs: 72, sm: 88 },
              height: { xs: 94, sm: 118 },
              borderRadius: 1,
              flexShrink: 0,
            }}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Skeleton variant="text" width="60%" height={32} />
            <Skeleton variant="text" width="40%" />
            <Box sx={{ display: "flex", gap: 1, mt: 1.5 }}>
              <Skeleton variant="rounded" width={100} height={36} />
              <Skeleton variant="rounded" width={130} height={36} />
            </Box>
          </Box>
        </Card>

        {/* Applications skeleton */}
        <Box
          sx={{
            mb: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Skeleton variant="text" width={150} height={32} />
          <Skeleton variant="rounded" width={150} height={36} />
        </Box>
        {[1, 2].map((i) => (
          <Skeleton key={i} variant="rounded" height={120} sx={{ mb: 2 }} />
        ))}
      </>
    );
  }

  // Error state with retry
  if (cvError || applicationsError) {
    return renderPage(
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
    );
  }

  const handleOpenCv = () => {
    if (effectiveCvId) {
      router.push(cvPath(effectiveCvId));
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

    try {
      const updateData = { [field]: value || null };
      await updateCvMetadata(updateData);

      // Note: Chat context is now managed separately via chatContextStore
      // Users can add CV to chat context using the "Add to Chat" button

      showSnackbar(
        `${field.replace(/_/g, " ")} updated successfully`,
        "success"
      );
    } catch (error) {
      console.error(`Failed to update ${field}:`, error);
      showSnackbar(
        `Failed to update ${field.replace(/_/g, " ")}. Please try again.`,
        "error"
      );
      throw error;
    }
  };

  const statusLabel = cv?.status
    ? (STATUS_LABELS[cv.status] ?? cv.status)
    : null;
  const jobLine = [cv?.job_title, cv?.company_name]
    .filter(Boolean)
    .join(" at ");

  return renderPage(
    <>
      {/* The CV: its page, name, status and job, actions and job details */}
      <Card variant="outlined" sx={{ mb: 4 }}>
        {/* The page beside the name; on a phone the actions take the card's width under both */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: cv ? "auto minmax(0, 1fr)" : "minmax(0, 1fr)",
            columnGap: { xs: 1.5, sm: 2 },
            p: 2,
          }}
        >
          {cv && (
            <Box
              sx={{
                gridRow: { sm: "span 2" },
                alignSelf: "start",
                p: 1,
                bgcolor: "action.hover",
                borderRadius: 1,
              }}
            >
              <CVPagePreview
                cv={cv}
                size="small"
                sx={{ width: { xs: 56, sm: 72 } }}
              />
            </Box>
          )}
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ mx: -0.5 }}>
              <EditableField
                label="CV name"
                hideLabel
                value={cv?.cv_name || ""}
                onSave={(value) => handleUpdateField("cv_name", value)}
                placeholder="Enter CV name..."
                variant="h6"
                emptyText="Untitled CV"
              />
            </Box>
            {(statusLabel || jobLine) && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ overflowWrap: "anywhere" }}
              >
                {statusLabel && cv?.status && (
                  <>
                    <Box
                      component="span"
                      aria-hidden
                      sx={{
                        display: "inline-block",
                        width: 8,
                        height: 8,
                        mr: 0.75,
                        borderRadius: "50%",
                        verticalAlign: "middle",
                        bgcolor: STATUS_DOT_COLORS[cv.status] ?? "text.disabled",
                      }}
                    />
                    <span>{statusLabel}</span>
                  </>
                )}
                {statusLabel && jobLine && " · "}
                {jobLine && <span>{jobLine}</span>}
              </Typography>
            )}
          </Box>

          <Box sx={{ gridColumn: { xs: "1 / -1", sm: "auto" }, minWidth: 0 }}>
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 1,
                mt: 1.5,
              }}
            >
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<FileOpenIcon />}
                onClick={handleOpenCv}
                sx={actionButtonSx}
              >
                Open CV
              </Button>
              {/* Finalize while not finalized, Download once finalized */}
              {cv?.status !== CvStatus.FINALIZED ? (
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={
                    isFinalizing ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <FinalizeIcon />
                    )
                  }
                  onClick={handleFinalizeCv}
                  disabled={isFinalizing}
                  sx={actionButtonSx}
                >
                  Finalize PDF
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<DownloadIcon />}
                  onClick={handleDownloadCv}
                  sx={actionButtonSx}
                >
                  Download PDF
                </Button>
              )}
              <Button
                startIcon={<ChangeIcon />}
                onClick={() =>
                  usePanelStore.getState().setActivePanel("cv-lists")
                }
                sx={{ flexShrink: 0, height: 36, ...focusRingSx }}
              >
                Change CV
              </Button>
            </Box>

            <Button
              size="small"
              onClick={() => setMetadataExpanded(!metadataExpanded)}
              aria-expanded={metadataExpanded}
              aria-controls={detailsId}
              endIcon={
                <ExpandMoreIcon
                  sx={{
                    transition: "transform 0.2s ease-in-out",
                    transform: metadataExpanded ? "rotate(180deg)" : "none",
                  }}
                />
              }
              sx={{ mt: 1, ml: -1, color: "text.secondary", ...focusRingSx }}
            >
              Job details
            </Button>
          </Box>
        </Box>

        {/* Job details: the CV's job fields, editable */}
        <Collapse in={metadataExpanded} timeout={300}>
          <Box
            id={detailsId}
            sx={{
              px: 2,
              pt: 1.5,
              pb: 2,
              borderTop: 1,
              borderColor: "divider",
            }}
          >
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                columnGap: 2,
                // EditableField sets its labels in capitals; here they read in sentence case.
                "& .MuiTypography-caption": {
                  textTransform: "none",
                  letterSpacing: 0,
                  fontSize: "0.75rem",
                },
              }}
            >
              <EditableField
                label="Job title"
                value={cv?.job_title || ""}
                onSave={(value) => handleUpdateField("job_title", value)}
                placeholder="e.g., Senior Software Engineer"
                emptyText="No job title"
              />
              <EditableField
                label="Company"
                value={cv?.company_name || ""}
                onSave={(value) => handleUpdateField("company_name", value)}
                placeholder="e.g., Acme Corp"
                emptyText="No company"
              />
              <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
                <EditableField
                  label="Job post URL"
                  value={cv?.job_post_url || ""}
                  onSave={(value) => handleUpdateField("job_post_url", value)}
                  placeholder="https://..."
                  emptyText="No URL"
                  isUrl={true}
                />
              </Box>
              <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
                <EditableField
                  label="Job description"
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

            {/* Tags */}
            {cv?.tags && cv.tags.length > 0 && (
              <Box sx={{ px: 0.5 }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ mb: 0.75, display: "block" }}
                >
                  Tags
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                  {cv.tags.map((tag: string) => (
                    <Chip
                      key={tag}
                      label={tag}
                      size="small"
                      variant="outlined"
                      icon={<TagIcon />}
                    />
                  ))}
                </Box>
              </Box>
            )}
          </Box>
        </Collapse>
      </Card>

      {/* Applications */}
      <Box
        sx={{
          mb: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
            Applications
          </Typography>
          <CountBadge count={applications?.length || 0} />
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setEditingApplication(null);
            setIsFormVisible(true);
          }}
          sx={focusRingSx}
        >
          Add application
        </Button>
      </Box>

      {/* Empty State for No Applications */}
      {(!applications || applications.length === 0) && !isFormVisible && (
        <Box sx={emptyStateSx}>
          <SendIcon sx={{ fontSize: 48, color: "text.disabled", mb: 1.5 }} />
          <Typography
            variant="h6"
            component="h3"
            color="text.secondary"
            sx={{ mb: 2 }}
          >
            No applications yet
          </Typography>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => {
              setEditingApplication(null);
              setIsFormVisible(true);
            }}
            sx={focusRingSx}
          >
            Add your first application
          </Button>
        </Box>
      )}

      {/* Application Form (when adding new application) */}
      {isFormVisible && !editingApplication && (
        <Box sx={{ mb: 2 }}>
          <ApplicationForm
            onSubmit={async (data) => {
              if (!effectiveCvId) return;

              // Optimistic update - immediately show the new application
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

              // Optimistically update the UI
              mutateApplications(
                [...(applications || []), tempApplication],
                false
              );
              setIsFormVisible(false);

              try {
                await createApplicationAction(data as CreateCvApplicationDto);
                showSnackbar("Application created successfully", "success");
              } catch (error) {
                console.error("Failed to create application:", error);
                // Revert optimistic update on error
                mutateApplications();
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
        <Box>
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

                    try {
                      await updateApplicationAction(
                        editingApplication.id,
                        data as UpdateCvApplicationDto
                      );
                      setIsFormVisible(false);
                      setEditingApplication(null);
                      showSnackbar(
                        "Application updated successfully",
                        "success"
                      );
                    } catch (error) {
                      console.error("Failed to update application:", error);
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

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <DialogTitle>Delete application</DialogTitle>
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

              try {
                await deleteApplicationAction(applicationToDelete.id);
                setDeleteDialogOpen(false);
                setApplicationToDelete(null);
                showSnackbar("Application deleted successfully", "success");
              } catch (error) {
                console.error("Failed to delete application:", error);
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
    </>
  );
};

export default ApplicationDetail;
