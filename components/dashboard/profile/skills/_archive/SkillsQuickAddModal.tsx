/**
 * SkillsQuickAddModal Component
 * 
 * Modal for quickly adding multiple skills at once.
 * Supports comma-separated or line-separated input with default category/proficiency.
 */

import React, { useState, useMemo } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Typography,
  Chip,
  Stack,
  Alert,
} from '@mui/material';
import type { SkillItem } from '@/config/schemas/skills.schema';

interface SkillsQuickAddModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (skills: Omit<SkillItem, 'id' | 'display_order'>[]) => Promise<void>;
  existingSkills: string[]; // List of existing skill names for duplicate detection
}

const CATEGORY_OPTIONS = [
  'Programming Language',
  'Framework',
  'Tool',
  'Software',
  'Technical Skill',
  'Soft Skill',
  'Language',
  'Other',
];

const PROFICIENCY_OPTIONS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];

export const SkillsQuickAddModal: React.FC<SkillsQuickAddModalProps> = ({
  open,
  onClose,
  onAdd,
  existingSkills,
}) => {
  const [inputText, setInputText] = useState('');
  const [defaultCategory, setDefaultCategory] = useState('');
  const [defaultProficiency, setDefaultProficiency] = useState('');
  const [loading, setLoading] = useState(false);

  // Parse input text into skill names
  const parsedSkills = useMemo(() => {
    if (!inputText.trim()) return [];

    // Split by comma or newline
    const skills = inputText
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    // Remove duplicates (case-insensitive)
    const uniqueSkills = Array.from(
      new Set(skills.map((s) => s.toLowerCase()))
    ).map((lower) => skills.find((s) => s.toLowerCase() === lower)!);

    return uniqueSkills;
  }, [inputText]);

  // Detect duplicates with existing skills
  const { newSkills, duplicates } = useMemo(() => {
    const existingLower = new Set(existingSkills.map((s) => s.toLowerCase()));
    const newSkills: string[] = [];
    const duplicates: string[] = [];

    parsedSkills.forEach((skill) => {
      if (existingLower.has(skill.toLowerCase())) {
        duplicates.push(skill);
      } else {
        newSkills.push(skill);
      }
    });

    return { newSkills, duplicates };
  }, [parsedSkills, existingSkills]);

  const handleAdd = async () => {
    if (newSkills.length === 0) return;

    setLoading(true);
    try {
      const skillsToAdd: Omit<SkillItem, 'id' | 'display_order'>[] = newSkills.map((name) => ({
        skill_name: name,
        category: defaultCategory || undefined,
        proficiency: defaultProficiency || undefined,
      }));

      await onAdd(skillsToAdd);
      handleClose();
    } catch (error) {
      console.error('Failed to add skills:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setInputText('');
    setDefaultCategory('');
    setDefaultProficiency('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>Add Skills</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          {/* Instructions */}
          <Alert severity="info">
            Add one or multiple skills. Separate multiple skills with commas or new lines.
            <br />
            <strong>Examples:</strong>
            <br />
            Single: <code>TypeScript</code>
            <br />
            Multiple: <code>JavaScript, Python, React, Node.js</code>
          </Alert>

          {/* Input Text Area */}
          <TextField
            label="Skills"
            multiline
            rows={6}
            fullWidth
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onBlur={(e) => setInputText(e.target.value.trim())}
            placeholder="TypeScript&#10;React&#10;Node.js&#10;Docker&#10;AWS"
            helperText={
              parsedSkills.length === 0
                ? 'Enter skill names above'
                : parsedSkills.length === 1
                ? '1 skill detected'
                : `${parsedSkills.length} skills detected`
            }
          />

          {/* Default Category */}
          <FormControl fullWidth>
            <InputLabel>Default Category (Optional)</InputLabel>
            <Select
              value={defaultCategory}
              label="Default Category (Optional)"
              onChange={(e) => setDefaultCategory(e.target.value)}
            >
              <MenuItem value="">
                <em>None</em>
              </MenuItem>
              {CATEGORY_OPTIONS.map((cat) => (
                <MenuItem key={cat} value={cat}>
                  {cat}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Default Proficiency */}
          <FormControl fullWidth>
            <InputLabel>Default Proficiency (Optional)</InputLabel>
            <Select
              value={defaultProficiency}
              label="Default Proficiency (Optional)"
              onChange={(e) => setDefaultProficiency(e.target.value)}
            >
              <MenuItem value="">
                <em>None</em>
              </MenuItem>
              {PROFICIENCY_OPTIONS.map((prof) => (
                <MenuItem key={prof} value={prof}>
                  {prof}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Preview */}
          {parsedSkills.length > 0 && (
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Preview ({newSkills.length} new, {duplicates.length} duplicate
                {duplicates.length !== 1 ? 's' : ''})
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                {newSkills.map((skill) => (
                  <Chip key={skill} label={skill} color="success" size="small" />
                ))}
                {duplicates.map((skill) => (
                  <Chip
                    key={skill}
                    label={`${skill} (duplicate)`}
                    color="warning"
                    size="small"
                  />
                ))}
              </Box>
            </Box>
          )}

          {/* Warnings */}
          {duplicates.length > 0 && (
            <Alert severity="warning">
              {duplicates.length} skill{duplicates.length !== 1 ? 's' : ''} already exist
              {duplicates.length !== 1 ? '' : 's'} and will be skipped.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleAdd}
          variant="contained"
          disabled={loading || newSkills.length === 0}
        >
          Add {newSkills.length} Skill{newSkills.length !== 1 ? 's' : ''}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SkillsQuickAddModal;
