import { Box, Typography, Stack, Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import { isJobAnalysisData } from '@/lib/chat/typeGuards';

interface JobAnalysisViewProps {
  data: unknown;
}

const DataRow = ({ label, value }: { label: string; value: string }) => {
  const theme = useTheme();
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
      <Typography
        variant="caption"
        sx={{
          fontWeight: 600,
          color: theme.palette.text.primary,
          minWidth: '80px',
          fontSize: '0.6875rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: theme.palette.text.secondary, flex: 1 }}>
        {value}
      </Typography>
    </Box>
  );
};

export function JobAnalysisView({ data }: JobAnalysisViewProps) {
  const theme = useTheme();
  
  if (!isJobAnalysisData(data)) {
    return (
      <Typography variant="body2" color="error">
        Invalid job analysis data
      </Typography>
    );
  }
  
  const jobData = data;

  return (
    <Stack spacing={1.5}>
      <DataRow label="Role" value={jobData.job_title} />
      {jobData.company && <DataRow label="Company" value={jobData.company} />}

      {jobData.skills?.length > 0 && (
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: theme.palette.text.primary,
              fontSize: '0.6875rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              mb: 0.75,
              display: 'block',
            }}
          >
            Skills ({jobData.skills.length})
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {jobData.skills?.map((skill) => (
              <Chip
                key={skill.name}
                label={skill.name}
                size="small"
                sx={{
                  height: 20,
                  fontSize: '0.6875rem',
                  backgroundColor:
                    skill.importance === 'required'
                      ? alpha(theme.palette.error.main, 0.1)
                      : alpha(theme.palette.text.secondary, 0.08),
                  color:
                    skill.importance === 'required' ? theme.palette.error.main : theme.palette.text.secondary,
                  border: `1px solid ${
                    skill.importance === 'required'
                      ? alpha(theme.palette.error.main, 0.3)
                      : alpha(theme.palette.text.secondary, 0.2)
                  }`,
                  fontWeight: skill.importance === 'required' ? 600 : 500,
                }}
              />
            ))}
          </Box>
        </Box>
      )}

      {jobData.technologies?.length > 0 && (
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: theme.palette.text.primary,
              fontSize: '0.6875rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              mb: 0.75,
              display: 'block',
            }}
          >
            Technologies
          </Typography>
          <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: theme.palette.text.secondary }}>
            {jobData.technologies.join(', ')}
          </Typography>
        </Box>
      )}

      {jobData.tailoring_strategy?.emphasis_areas?.length > 0 && (
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: theme.palette.text.primary,
              fontSize: '0.6875rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              mb: 0.75,
              display: 'block',
            }}
          >
            Emphasize
          </Typography>
          <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: theme.palette.text.secondary }}>
            {jobData.tailoring_strategy.emphasis_areas.join(', ')}
          </Typography>
        </Box>
      )}
    </Stack>
  );
}
