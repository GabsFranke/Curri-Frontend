import { Box, Typography, Collapse } from '@mui/material';
import { useState } from 'react';
import { useTheme, alpha } from '@mui/material/styles';
import { ContextItem } from '@/types/context-gathering.types';
import { renderContextData } from '../context-renderers';

interface ContextGatheringItemProps {
  item: ContextItem;
}

export function ContextGatheringItem({ item }: ContextGatheringItemProps) {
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
          boxShadow: `0 2px 8px ${alpha(theme.palette.primary.main, 0.08)}`,
        },
      }}
    >
      <Box
        onClick={() => setExpanded(!expanded)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          px: 1.5,
          py: 1,
          transition: 'background-color 0.2s ease',
          '&:hover': {
            backgroundColor: alpha(theme.palette.action.hover, 0.5),
          },
        }}
      >
        <Typography
          variant="body2"
          sx={{
            fontSize: '0.8125rem',
            color: theme.palette.text.primary,
            fontWeight: 500,
            flex: 1,
          }}
        >
          {item.itemLabel}
        </Typography>
        <Box
          sx={{
            width: 16,
            height: 16,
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
            sx={{ width: 12, height: 12 }}
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M7 10l5 5 5-5z" />
          </Box>
        </Box>
      </Box>

      <Collapse in={expanded} timeout={250}>
        <Box
          sx={{
            px: 1.5,
            py: 1.5,
            borderTop: `1px solid ${theme.palette.divider}`,
            backgroundColor: alpha(theme.palette.background.default, 0.3),
          }}
        >
          {renderContextData(item.messageType, item.rawData)}
        </Box>
      </Collapse>
    </Box>
  );
}
