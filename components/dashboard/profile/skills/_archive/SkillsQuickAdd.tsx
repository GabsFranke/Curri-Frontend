/**
 * SkillsQuickAdd Component
 * 
 * Inline collapsible panel for quickly adding multiple skills.
 * Appears above the table when "Add Skills" is clicked.
 * Allows individual category/proficiency assignment per skill.
 */

import React, { useState, useMemo } from 'react';
import {
  Paper,
  TextField,
  FormControl,
  Select,
  MenuItem,
  Button,
  Typography,
  Stack,
  Collapse,
  IconButton,
  alpha,
  useTheme,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import {
  Close as CloseIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import type { SkillItem } from '@/config/schemas/skills.schema';

interface SkillsQuickAddProps {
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

interface ParsedSkill {
  name: string;
  category: string;
  proficiency: string;
  isDuplicate: boolean;
}

export const SkillsQuickAdd: React.FC<SkillsQuickAddProps> = ({
  open,
  onClose,
  onAdd,
  existingSkills,
}) => {
  const theme = useTheme();
  const [inputText, setInputText] = useState('');
  const [skills, setSkills] = useState<ParsedSkill[]>([]);
  const [loading, setLoading] = useState(false);

  // Parse input text into skill names
  const parsedNames = useMemo(() => {
    if (!inputText.trim()) return [];

    // Split by comma or newline
    const names = inputText
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    // Remove duplicates (case-insensitive)
    const uniqueNames = Array.from(
      new Set(names.map((s) => s.toLowerCase()))
    ).map((lower) => names.find((s) => s.toLowerCase() === lower)!);

    return uniqueNames;
  }, [inputText]);

  // Update skills list when input changes
  React.useEffect(() => {
    if (parsedNames.length === 0) {
      setSkills([]);
      return;
    }

    const existingLower = new Set(existingSkills.map((s) => s.toLowerCase()));

    // Add new skills, preserve existing ones
    setSkills((prev) => {
      const prevMap = new Map(prev.map((s) => [s.name.toLowerCase(), s]));
      
      return parsedNames.map((name) => {
        const existing = prevMap.get(name.toLowerCase());
        const isDuplicate = existingLower.has(name.toLowerCase());
        
        if (existing) {
          // Keep existing settings but update duplicate status
          return { ...existing, name, isDuplicate };
        }
        
        // New skill with defaults
        return {
          name,
          category: '',
          proficiency: '',
          isDuplicate,
        };
      });
    });
  }, [parsedNames, existingSkills]);

  const handleUpdateSkill = (index: number, field: keyof ParsedSkill, value: string) => {
    setSkills((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleRemoveSkill = (index: number) => {
    setSkills((prev) => prev.filter((_, i) => i !== index));
    
    // Also update input text
    const remainingNames = skills.filter((_, i) => i !== index).map((s) => s.name);
    setInputText(remainingNames.join(', '));
  };

  const handleAdd = async () => {
    const newSkills = skills.filter((s) => !s.isDuplicate);
    if (newSkills.length === 0) return;

    setLoading(true);
    try {
      const skillsToAdd: Omit<SkillItem, 'id' | 'display_order'>[] = newSkills.map((skill) => ({
        skill_name: skill.name,
        category: skill.category || undefined,
        proficiency: skill.proficiency || undefined,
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
    setSkills([]);
    onClose();
  };

  const newSkillsCount = skills.filter((s) => !s.isDuplicate).length;
  const duplicatesCount = skills.filter((s) => s.isDuplicate).length;

  return (
    <Collapse in={open}>
      <Paper
        elevation={0}
        sx={{
          mb: 2,
          p: 2,
          bgcolor: alpha(theme.palette.primary.main, 0.04),
          border: '1px solid',
          borderColor: alpha(theme.palette.primary.main, 0.2),
          borderRadius: 1,
        }}
      >
        <Stack spacing={2}>
          {/* Header */}
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography variant="subtitle1" fontWeight={600}>
              Add Skills
            </Typography>
            <IconButton size="small" onClick={handleClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>

          {/* Instructions */}
          <Typography variant="body2" color="text.secondary">
            Enter skill names separated by commas or new lines, then set category and proficiency for each.
          </Typography>

          {/* Input */}
          <TextField
            label="Skill Names"
            multiline
            maxRows={4}
            fullWidth
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onBlur={(e) => setInputText(e.target.value.trim())}
            placeholder="TypeScript, React, Leadership, Docker..."
            helperText={
              skills.length === 0
                ? 'Enter skill names above'
                : `${skills.length} skill${skills.length !== 1 ? 's' : ''} detected`
            }
            size="small"
          />

          {/* Skills Table */}
          {skills.length > 0 && (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Skill Name</TableCell>
                    <TableCell>Category</TableCell>
                    <TableCell>Proficiency</TableCell>
                    <TableCell width={50} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {skills.map((skill, index) => (
                    <TableRow
                      key={index}
                      sx={{
                        bgcolor: skill.isDuplicate
                          ? alpha(theme.palette.warning.main, 0.08)
                          : undefined,
                      }}
                    >
                      <TableCell>
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <Typography variant="body2">{skill.name}</Typography>
                          {skill.isDuplicate && (
                            <Typography
                              variant="caption"
                              color="warning.main"
                              sx={{ fontStyle: 'italic' }}
                            >
                              (duplicate)
                            </Typography>
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <FormControl fullWidth size="small" disabled={skill.isDuplicate}>
                          <Select
                            value={skill.category}
                            onChange={(e) =>
                              handleUpdateSkill(index, 'category', e.target.value)
                            }
                            displayEmpty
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
                      </TableCell>
                      <TableCell>
                        <FormControl fullWidth size="small" disabled={skill.isDuplicate}>
                          <Select
                            value={skill.proficiency}
                            onChange={(e) =>
                              handleUpdateSkill(index, 'proficiency', e.target.value)
                            }
                            displayEmpty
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
                      </TableCell>
                      <TableCell>
                        <IconButton
                          size="small"
                          onClick={() => handleRemoveSkill(index)}
                          disabled={loading}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {/* Summary */}
          {skills.length > 0 && (
            <Typography variant="caption" color="text.secondary">
              {newSkillsCount} new skill{newSkillsCount !== 1 ? 's' : ''}
              {duplicatesCount > 0 &&
                `, ${duplicatesCount} duplicate${duplicatesCount !== 1 ? 's' : ''} (will be skipped)`}
            </Typography>
          )}

          {/* Actions */}
          <Stack direction="row" spacing={1} justifyContent="flex-end">
            <Button onClick={handleClose} disabled={loading} size="small">
              Cancel
            </Button>
            <Button
              onClick={handleAdd}
              variant="contained"
              disabled={loading || newSkillsCount === 0}
              startIcon={<AddIcon />}
              size="small"
            >
              Add {newSkillsCount > 0 && `${newSkillsCount} `}Skill
              {newSkillsCount !== 1 ? 's' : ''}
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Collapse>
  );
};

export default SkillsQuickAdd;
