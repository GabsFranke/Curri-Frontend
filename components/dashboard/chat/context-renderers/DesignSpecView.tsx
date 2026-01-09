import { Box } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import ReactMarkdown from 'react-markdown';
import { DesignSpecData } from '@/types/context-gathering.types';

interface DesignSpecViewProps {
  data: unknown;
}

export function DesignSpecView({ data }: DesignSpecViewProps) {
  const theme = useTheme();
  const designData = data as DesignSpecData;

  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 1,
        backgroundColor: alpha(theme.palette.background.default, 0.5),
        border: `1px solid ${theme.palette.divider}`,
        '& h2': {
          fontSize: '0.875rem',
          fontWeight: 600,
          mt: 1.5,
          mb: 0.75,
          color: theme.palette.text.primary,
          '&:first-of-type': { mt: 0 },
        },
        '& h3': {
          fontSize: '0.8125rem',
          fontWeight: 600,
          mt: 1,
          mb: 0.5,
          color: theme.palette.text.primary,
        },
        '& p': {
          fontSize: '0.8125rem',
          mb: 0.75,
          color: theme.palette.text.secondary,
          lineHeight: 1.5,
        },
        '& ul': {
          fontSize: '0.8125rem',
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
          fontSize: '0.75rem',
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
