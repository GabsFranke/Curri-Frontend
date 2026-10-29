import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
} from '@mui/material';

interface ResetDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const ResetDialog: React.FC<ResetDialogProps> = ({
  open,
  onClose,
  onConfirm,
}) => {
  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>Reset to Template Defaults</DialogTitle>
      <DialogContent>
        <Typography>
          Are you sure you want to reset all style customizations to the
          template defaults? This action cannot be undone.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          onClick={onConfirm}
          color="warning"
          variant="contained"
        >
          Reset
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ResetDialog;
