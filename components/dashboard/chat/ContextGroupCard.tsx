import { Box, Typography, Collapse, Stack } from '@mui/material';
import { useState } from 'react';
import { useTheme, alpha } from '@mui/material/styles';
import { ContextGroup } from '@/types/context-gathering.types';
import { ContextItemDetail } from './ContextItemDetail';

interface ContextGroupCardProps {
  group: ContextGroup;
}

export function ContextGroupCard({ group }: ContextGroupCardProps) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);

  return (
    <Box
      sx={{
        borderRadius: 1,
        border: `1px solid ${theme.palette.divider}`,
        backgroundColor: theme.palette.background.paper,
        overflow: 'hidden',
        transition: 'all 0.2s ease',
        '&:hover': {
          borderColor: alpha(theme.palette.primary.main, 0.3),
          boxShadow: `0 2px 12px ${alpha(theme.palette.primary.main, 0.1)}`,
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          px: 1.5,
          py: 1.25,
          transition: 'background-color 0.2s ease',
          '&:hover': {
            backgroundColor: alpha(theme.palette.action.hover, 0.5),
          },
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <Typography
          variant="body2"
          sx={{
            fontWeight: 600,
            fontSize: '0.875rem',
            color: theme.palette.text.primary,
          }}
        >
          {group.category} ({group.items.length})
        </Typography>
        <Box
          sx={{
            width: 18,
            height: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'transform 0.2s ease',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            color: theme.palette.text.secondary,
          }}
        >
          <Box
            component="svg"
            sx={{ width: 14, height: 14 }}
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M7 10l5 5 5-5z" />
          </Box>
        </Box>
      </Box>

      <Collapse in={expanded} timeout={250}>
        <Stack
          spacing={1}
          sx={{
            px: 1.5,
            py: 1.5,
            borderTop: `1px solid ${theme.palette.divider}`,
            backgroundColor: alpha(theme.palette.background.default, 0.3),
          }}
        >
          {group.items.map((item) => (
            <ContextItemDetail key={item.id} item={item} />
          ))}
        </Stack>
      </Collapse>
    </Box>
  );
}
