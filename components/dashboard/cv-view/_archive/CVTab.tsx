import React from "react";
import { Tab, Box, IconButton, Tooltip } from "@mui/material";
import { useCvData } from "@/hooks/useCvData";
import { TabProps } from "@mui/material/Tab";
import CloseIcon from "@mui/icons-material/Close";
import { useTheme } from "@mui/material/styles";
import { stylePatterns } from "@/styles/themeUtils";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { useRouter } from "next/navigation";

interface CVTabProps extends TabProps {
  cvId: string;
  onClose: (cvId: string) => string | null;
}

const CVTab = React.forwardRef<HTMLDivElement, CVTabProps>(
  ({ cvId, value, onClose, ...props }, ref) => {
    const { data: cvData } = useCvData(cvId, false);
    const theme = useTheme();
    const { setActiveDocument, clearActiveDocument } = useActiveDocumentStore();
    const { setSelectedCv } = useCVManagementStore();
    const router = useRouter();

    const handleClose = (event: React.MouseEvent) => {
      event.stopPropagation();

      const nextCvId = onClose(cvId);
      if (nextCvId) {
        router.push(`/dashboard/my-cvs/${nextCvId}`);
        setActiveDocument(nextCvId, "cv");
        setSelectedCv(nextCvId);
      } else {
        clearActiveDocument();
        router.push("/dashboard/my-cvs");
        setSelectedCv(null);
        // Note: Chat context is now managed separately via chatContextStore
      }
    };

    return (
      <Tab
        component="div"
        {...props}
        ref={ref}
        key={cvId}
        value={value}
        sx={{
          height: theme.spacing(3),
          px: 0.5,
          m: 0,
          minWidth: 120,
          maxWidth: 280,
          textTransform: "none",
          typography: "body2",
          "&.Mui-selected": {
            color: theme.palette.primary.main,
            backgroundColor: theme.palette.action.selected,
          },
          "&:hover": {
            backgroundColor: theme.palette.action.hover,
          },
        }}
        label={
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              maxWidth: "100%",
            }}
          >
            <Box
              component="span"
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                display: "block",
                flex: 1,
                minWidth: 0,
              }}
            >
              {cvData?.cv_name || `CV ${cvId.substring(0, 4)}...`}
            </Box>
            <Tooltip title="Close tab">
              <IconButton
                size="small"
                onClick={handleClose}
                sx={{
                  ml: 1,
                  opacity: 0.7,
                  flexShrink: 0,
                  ...stylePatterns.interactive(theme),
                  "&:hover": {
                    opacity: 1,
                  },
                }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        }
      />
    );
  }
);

CVTab.displayName = "CVTab";

export default CVTab;
