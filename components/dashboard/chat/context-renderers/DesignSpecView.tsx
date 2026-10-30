import { Box, Typography } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import ReactMarkdown from 'react-markdown';
import { isDesignSpecData } from '@/lib/chat/typeGuards';

interface DesignSpecViewProps {
  data: unknown;
}

export function DesignSpecView({ data }: DesignSpecViewProps) {
  const theme = useTheme();
  
  if (!isDesignSpecData(data)) {
    return (
      <Typography variant="body2" color="error">
        Invalid design specification data
      </Typography>
    );
  }
  
  const designData = data;

  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 1,
        backgroundColor: alpha(theme.palette.background.default, 0.5),
        border: `1px solid ${theme.palette.divider}`,
        '& h2': {
          fontSize: theme.typography.body2.fontSize,
          fontWeight: 600,
          mt: 1.5,
          mb: 0.75,
          color: theme.palette.text.primary,
          '&:first-of-type': { mt: 0 },
        },
        '& h3': {
          fontSize: theme.typography.body2.fontSize,
          fontWeight: 600,
          mt: 1,
          mb: 0.5,
          color: theme.palette.text.primary,
        },
        '& p': {
          fontSize: theme.typography.body2.fontSize,
          mb: 0.75,
          color: theme.palette.text.secondary,
          lineHeight: 1.5,
        },
        '& ul': {
          fontSize: theme.typography.body2.fontSize,
          pl: 2.5,
          mb: 0.75,
          color: theme.palette.text.secondary,
          '& li': { mb: 0.25 },
        },
        '& strong': {
          fontWeight: 600,
          color: theme.palette.text.primary,
        },
        '& code': {
          fontSize: theme.typography.caption.fontSize,
          px: 0.5,
          py: 0.25,
          borderRadius: 0.5,
          backgroundColor: alpha(theme.palette.text.primary, 0.08),
          color: theme.palette.text.primary,
        },
      }}
    >
      <ReactMarkdown>{designData.design_specification}</ReactMarkdown>
    </Box>
  );
}
