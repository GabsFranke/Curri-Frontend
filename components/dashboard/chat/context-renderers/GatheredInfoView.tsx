import { Box, Typography, Stack, Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import { formatLabel } from '@/lib/chat/formatUtils';
import { isGatheredInformationData } from '@/lib/chat/typeGuards';

interface GatheredInfoViewProps {
  data: unknown;
}

export function GatheredInfoView({ data }: GatheredInfoViewProps) {
  const theme = useTheme();
  
  if (!isGatheredInformationData(data)) {
    return (
      <Typography variant="body2" color="error">
        Invalid gathered information data
      </Typography>
    );
  }
  
  const gatheredData = data;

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

      {gatheredData.gathered_data?.map((entry, index) => (
        <Box
          key={`${entry.raw_text.substring(0, 50)}-${index}`}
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
      ))}
    </Stack>
  );
}
