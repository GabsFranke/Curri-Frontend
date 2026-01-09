import { Box, Typography, Stack, Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import { GatheredInformationData } from '@/types/context-gathering.types';

interface GatheredInfoViewProps {
  data: unknown;
}

function formatLabel(text: string): string {
  return text
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function GatheredInfoView({ data }: GatheredInfoViewProps) {
  const theme = useTheme();
  const gatheredData = data as GatheredInformationData;

  return (
    <Stack spacing={1.5}>
      <Chip
        label={formatLabel(gatheredData.section_type)}
        size="small"
        sx={{
          height: 20,
          fontSize: '0.6875rem',
          fontWeight: 600,
          alignSelf: 'flex-start',
          backgroundColor: alpha(theme.palette.warning.main, 0.1),
          color: theme.palette.warning.main,
          border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`,
        }}
      />

      {gatheredData.gathered_data?.map((entry, idx) => (
        <Box
          key={idx}
          sx={{
            p: 1.5,
            borderRadius: 1,
            backgroundColor: alpha(theme.palette.background.default, 0.5),
            border: `1px solid ${theme.palette.divider}`,
          }}
        >
          {entry.context && (
            <Typography
              variant="caption"
              sx={{
                fontWeight: 600,
                color: theme.palette.text.primary,
                fontSize: '0.6875rem',
                mb: 0.5,
                display: 'block',
              }}
            >
              {entry.context}
            </Typography>
          )}
          <Typography
            variant="body2"
            sx={{
              fontSize: '0.8125rem',
              color: theme.palette.text.secondary,
              lineHeight: 1.5,
            }}
          >
            {entry.raw_text}
          </Typography>
        </Box>
      )) || null}
    </Stack>
  );
}
