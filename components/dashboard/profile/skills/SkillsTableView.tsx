/**
 * SkillsTableView Component
 * 
 * Compact table view for managing large numbers of skills efficiently.
 * Supports multi-select, bulk actions, inline editing, and filtering.
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  IconButton,
  TextField,
  Select,
  MenuItem,
  Paper,
  Typography,
  Chip,
  Stack,
  Button,
  Menu,
  ListItemIcon,
  ListItemText,
  alpha,
  useTheme,
  TablePagination,
  Tooltip,
  FormControl,
  InputLabel,
  InputAdornment,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Compare as CompareIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  Search as SearchIcon,
  Add as AddIcon,
  ArrowUpward as ArrowUpwardIcon,
  ArrowDownward as ArrowDownwardIcon,
} from '@mui/icons-material';
import type { ProfileItem } from '@/types/profile-schema.types';
import { skillsSchema, type SkillItem } from '@/config/schemas/skills.schema';
import { validateField } from '@/lib/validation/fieldDefinitionToZod';
import { useSnackbar } from '@/hooks/useSnackbar';
import { SkillsQuickAdd } from './SkillsQuickAdd';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';

interface SkillsTableViewProps {
  activeItems: ProfileItem<SkillItem>[];
  draftItems: ProfileItem<SkillItem>[];
  onUpdate: (item: ProfileItem<SkillItem>, data: SkillItem) => Promise<void>;
  onDelete: (item: ProfileItem<SkillItem>) => Promise<void>;
  onAccept: (item: ProfileItem<SkillItem>) => Promise<void>;
  onReject: (item: ProfileItem<SkillItem>) => Promise<void>;
  onBulkDelete: (items: ProfileItem<SkillItem>[]) => Promise<void>;
  onBulkUpdate: (items: ProfileItem<SkillItem>[], fields: Partial<SkillItem>) => Promise<void>;
  onQuickAdd: (skills: Omit<SkillItem, 'id' | 'display_order'>[]) => Promise<void>;
  onCompareMode: () => void;
  loading?: boolean;
  existingSkills: string[];
}

type MergedSkillItem = ProfileItem<SkillItem> & {
  hasDraft: boolean;
  isNew: boolean;
  hasChanges: boolean;
  draftItem?: ProfileItem<SkillItem>;
};

export const SkillsTableView: React.FC<SkillsTableViewProps> = ({
  activeItems,
  draftItems,
  onUpdate,
  onDelete,
  onAccept,
  onReject,
  onBulkDelete,
  onBulkUpdate,
  onQuickAdd,
  onCompareMode,
  loading = false,
  existingSkills,
}) => {
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();

  // Local state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingData, setEditingData] = useState<Partial<SkillItem>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [proficiencyFilter, setProficiencyFilter] = useState<string>('all');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [menuItemId, setMenuItemId] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'name' | 'category' | 'proficiency' | 'status' | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);

  // Merge active and draft items
  const mergedItems = useMemo((): MergedSkillItem[] => {
    const itemMap = new Map<string, MergedSkillItem>();

    // Add active items
    activeItems.forEach((item) => {
      const canonicalId = item.version.canonical_id;
      itemMap.set(canonicalId, {
        ...item,
        hasDraft: false,
        isNew: false,
        hasChanges: false,
      });
    });

    // Add/merge drafts
    draftItems.forEach((draft) => {
      const canonicalId = draft.version.canonical_id;
      const existing = itemMap.get(canonicalId);

      if (existing) {
        // Draft for existing item (change)
        itemMap.set(canonicalId, {
          ...draft, // Show draft data
          hasDraft: true,
          isNew: false,
          hasChanges: true,
          draftItem: draft,
        });
      } else {
        // New item from AI
        itemMap.set(canonicalId, {
          ...draft,
          hasDraft: true,
          isNew: true,
          hasChanges: false,
          draftItem: draft,
        });
      }
    });

    return Array.from(itemMap.values());
  }, [activeItems, draftItems]);

  // Get unique categories and proficiencies for filters
  const { categories, proficiencies } = useMemo(() => {
    const cats = new Set<string>();
    const profs = new Set<string>();

    mergedItems.forEach((item) => {
      if (item.data.category) cats.add(item.data.category);
      if (item.data.proficiency) profs.add(item.data.proficiency);
    });

    return {
      categories: Array.from(cats).sort(),
      proficiencies: Array.from(profs).sort(),
    };
  }, [mergedItems]);

  // Filter and search items
  const filteredItems = useMemo(() => {
    let items = mergedItems.filter((item) => {
      // Search filter
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        const matchesSearch = item.data.skill_name?.toLowerCase().includes(searchLower);
        if (!matchesSearch) return false;
      }

      // Category filter
      if (categoryFilter !== 'all') {
        if (item.data.category !== categoryFilter) return false;
      }

      // Proficiency filter
      if (proficiencyFilter !== 'all') {
        if (item.data.proficiency !== proficiencyFilter) return false;
      }

      return true;
    });

    // Apply sorting
    if (sortBy) {
      items = [...items].sort((a, b) => {
        let aValue: string | number = '';
        let bValue: string | number = '';

        switch (sortBy) {
          case 'name':
            aValue = a.data.skill_name?.toLowerCase() || '';
            bValue = b.data.skill_name?.toLowerCase() || '';
            break;
          case 'category':
            aValue = a.data.category?.toLowerCase() || '';
            bValue = b.data.category?.toLowerCase() || '';
            break;
          case 'proficiency':
            aValue = a.data.proficiency?.toLowerCase() || '';
            bValue = b.data.proficiency?.toLowerCase() || '';
            break;
          case 'status':
            // Sort by: NEW (2) > CHANGED (1) > normal (0)
            aValue = a.isNew ? 2 : a.hasChanges ? 1 : 0;
            bValue = b.isNew ? 2 : b.hasChanges ? 1 : 0;
            break;
        }

        if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [mergedItems, searchTerm, categoryFilter, proficiencyFilter, sortBy, sortDirection]);

  // Paginate items
  const paginatedItems = useMemo(() => {
    const start = page * rowsPerPage;
    const end = start + rowsPerPage;
    return filteredItems.slice(start, end);
  }, [filteredItems, page, rowsPerPage]);

  // Selection handlers
  const handleSelectAll = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.checked) {
      const allIds = new Set(paginatedItems.map((item) => item.version.canonical_id));
      setSelectedIds(allIds);
    } else {
      setSelectedIds(new Set());
    }
  }, [paginatedItems]);

  const handleSelectOne = useCallback((canonicalId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(canonicalId)) {
        next.delete(canonicalId);
      } else {
        next.add(canonicalId);
      }
      return next;
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  // Edit handlers
  const handleStartEdit = useCallback((item: MergedSkillItem) => {
    setEditingId(item.version.canonical_id);
    setEditingData({
      skill_name: item.data.skill_name,
      category: item.data.category,
      proficiency: item.data.proficiency,
    });
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingId(null);
    setEditingData({});
  }, []);

  const handleSaveEdit = useCallback(async (item: MergedSkillItem) => {
    const newData = {
      ...item.data,
      ...editingData,
    } as SkillItem;

    // Validate skill_name field
    const skillNameField = skillsSchema.fields.find(f => f.key === 'skill_name');
    if (skillNameField) {
      const validationResult = validateField(skillNameField, newData.skill_name);
      if (!validationResult.success) {
        showSnackbar(validationResult.error, 'error');
        return;
      }
    }

    try {
      await onUpdate(item, newData);
      setEditingId(null);
      setEditingData({});
    } catch (error) {
      console.error('Failed to save edit:', error);
    }
  }, [editingData, onUpdate, showSnackbar]);

  // Menu handlers
  const handleMenuOpen = useCallback((event: React.MouseEvent<HTMLElement>, itemId: string) => {
    setAnchorEl(event.currentTarget);
    setMenuItemId(itemId);
  }, []);

  const handleMenuClose = useCallback(() => {
    setAnchorEl(null);
    setMenuItemId(null);
  }, []);

  const handleMenuAction = useCallback(async (action: string) => {
    const item = mergedItems.find((i) => i.version.canonical_id === menuItemId);
    if (!item) return;

    handleMenuClose();

    try {
      switch (action) {
        case 'edit':
          handleStartEdit(item);
          break;
        case 'delete':
          await onDelete(item);
          break;
        case 'accept':
          if (item.hasDraft && item.draftItem) {
            await onAccept(item.draftItem);
          }
          break;
        case 'reject':
          if (item.hasDraft && item.draftItem) {
            await onReject(item.draftItem);
          }
          break;
      }
    } catch (error) {
      console.error('Menu action failed:', error);
    }
  }, [mergedItems, menuItemId, handleMenuClose, handleStartEdit, onDelete, onAccept, onReject]);

  // Bulk action handlers
  const handleBulkDeleteClick = useCallback(() => {
    setShowBulkDeleteDialog(true);
  }, []);

  const handleBulkDeleteConfirm = useCallback(async () => {
    const itemsToDelete = mergedItems.filter((item) =>
      selectedIds.has(item.version.canonical_id)
    );
    setShowBulkDeleteDialog(false);
    await onBulkDelete(itemsToDelete);
    setSelectedIds(new Set());
  }, [mergedItems, selectedIds, onBulkDelete]);

  const handleBulkDeleteCancel = useCallback(() => {
    setShowBulkDeleteDialog(false);
  }, []);

  const handleBulkAccept = useCallback(async () => {
    const itemsToAccept = mergedItems.filter((item) =>
      selectedIds.has(item.version.canonical_id) && item.hasDraft && item.draftItem
    );
    
    if (itemsToAccept.length === 0) {
      showSnackbar('No draft items selected', 'warning');
      return;
    }

    try {
      await Promise.all(itemsToAccept.map((item) => onAccept(item.draftItem!)));
      setSelectedIds(new Set());
      showSnackbar(`${itemsToAccept.length} draft${itemsToAccept.length !== 1 ? 's' : ''} accepted`, 'success');
    } catch (error) {
      console.error('Failed to accept selected drafts:', error);
      showSnackbar('Failed to accept selected drafts', 'error');
    }
  }, [mergedItems, selectedIds, onAccept, showSnackbar]);

  const handleBulkReject = useCallback(async () => {
    const itemsToReject = mergedItems.filter((item) =>
      selectedIds.has(item.version.canonical_id) && item.hasDraft && item.draftItem
    );
    
    if (itemsToReject.length === 0) {
      showSnackbar('No draft items selected', 'warning');
      return;
    }

    try {
      await Promise.all(itemsToReject.map((item) => onReject(item.draftItem!)));
      setSelectedIds(new Set());
      showSnackbar(`${itemsToReject.length} draft${itemsToReject.length !== 1 ? 's' : ''} rejected`, 'success');
    } catch (error) {
      console.error('Failed to reject selected drafts:', error);
      showSnackbar('Failed to reject selected drafts', 'error');
    }
  }, [mergedItems, selectedIds, onReject, showSnackbar]);

  const handleBulkSetCategory = useCallback(async (category: string) => {
    const itemsToUpdate = mergedItems.filter((item) =>
      selectedIds.has(item.version.canonical_id)
    );
    await onBulkUpdate(itemsToUpdate, { category });
    setSelectedIds(new Set());
  }, [mergedItems, selectedIds, onBulkUpdate]);

  const handleBulkSetProficiency = useCallback(async (proficiency: string) => {
    const itemsToUpdate = mergedItems.filter((item) =>
      selectedIds.has(item.version.canonical_id)
    );
    await onBulkUpdate(itemsToUpdate, { proficiency });
    setSelectedIds(new Set());
  }, [mergedItems, selectedIds, onBulkUpdate]);

  // Handle sort
  const handleSort = useCallback((column: 'name' | 'category' | 'proficiency' | 'status') => {
    if (sortBy === column) {
      // Toggle direction
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      // New column, default to ascending
      setSortBy(column);
      setSortDirection('asc');
    }
  }, [sortBy]);
  const handleChangePage = useCallback((_event: unknown, newPage: number) => {
    setPage(newPage);
  }, []);

  const handleChangeRowsPerPage = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  }, []);

  const selectedCount = selectedIds.size;
  const hasDrafts = draftItems.length > 0;
  const isAllSelected = paginatedItems.length > 0 && selectedCount === paginatedItems.length;
  const isSomeSelected = selectedCount > 0 && selectedCount < paginatedItems.length;

  return (
    <Box>
      {/* Quick Add Panel */}
      <SkillsQuickAdd
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onAdd={onQuickAdd}
        existingSkills={existingSkills}
      />

      {/* Toolbar */}
      <Stack direction="row" spacing={2} mb={2} flexWrap="wrap" useFlexGap>
        {/* Search */}
        <TextField
          size="small"
          placeholder="Search skills..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onBlur={(e) => setSearchTerm(e.target.value.trim())}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
          sx={{ minWidth: 200, flex: 1 }}
        />

        {/* Category Filter */}
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Category</InputLabel>
          <Select
            value={categoryFilter}
            label="Category"
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <MenuItem value="all">All Categories</MenuItem>
            {categories.map((cat) => (
              <MenuItem key={cat} value={cat}>
                {cat}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Proficiency Filter */}
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Proficiency</InputLabel>
          <Select
            value={proficiencyFilter}
            label="Proficiency"
            onChange={(e) => setProficiencyFilter(e.target.value)}
          >
            <MenuItem value="all">All Levels</MenuItem>
            {proficiencies.map((prof) => (
              <MenuItem key={prof} value={prof}>
                {prof}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Actions */}
        <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
          {hasDrafts && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<CompareIcon />}
              onClick={onCompareMode}
            >
              Compare
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setQuickAddOpen(true)}
          >
            Add Skills
          </Button>
        </Box>
      </Stack>

      {/* Bulk Actions Bar */}
      {selectedCount > 0 && (
        <Paper
          elevation={0}
          sx={{
            mb: 2,
            px: 2,
            py: 1.5,
            bgcolor: alpha(theme.palette.primary.main, 0.08),
            border: '1px solid',
            borderColor: alpha(theme.palette.primary.main, 0.3),
          }}
        >
          <Stack direction="row" alignItems="center" spacing={2} flexWrap="wrap" useFlexGap>
            <Typography variant="body2" fontWeight={600}>
              {selectedCount} selected
            </Typography>
            
            {/* Draft Actions - Only show if any selected items have drafts */}
            {mergedItems.some((item) => selectedIds.has(item.version.canonical_id) && item.hasDraft) && (
              <>
                <Button 
                  size="small" 
                  variant="contained" 
                  color="success" 
                  onClick={handleBulkAccept}
                  startIcon={<CheckIcon />}
                >
                  Accept Selected
                </Button>
                <Button 
                  size="small" 
                  variant="outlined" 
                  color="error" 
                  onClick={handleBulkReject}
                  startIcon={<CloseIcon />}
                >
                  Reject Selected
                </Button>
              </>
            )}
            
            <Button size="small" variant="outlined" color="error" onClick={handleBulkDeleteClick}>
              Delete
            </Button>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Set Category</InputLabel>
              <Select
                label="Set Category"
                onChange={(e) => handleBulkSetCategory(e.target.value)}
                value=""
              >
                {categories.map((cat) => (
                  <MenuItem key={cat} value={cat}>
                    {cat}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Set Proficiency</InputLabel>
              <Select
                label="Set Proficiency"
                onChange={(e) => handleBulkSetProficiency(e.target.value)}
                value=""
              >
                {proficiencies.map((prof) => (
                  <MenuItem key={prof} value={prof}>
                    {prof}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button size="small" onClick={handleClearSelection}>
              Clear Selection
            </Button>
          </Stack>
        </Paper>
      )}

      {/* Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" sx={{ minWidth: 650, tableLayout: 'fixed' }}>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" sx={{ width: 50 }}>
                <Checkbox
                  indeterminate={isSomeSelected}
                  checked={isAllSelected}
                  onChange={handleSelectAll}
                  disabled={loading}
                />
              </TableCell>
              <TableCell
                sx={{
                  width: '30%',
                  cursor: 'pointer',
                  userSelect: 'none',
                  '&:hover': {
                    bgcolor: alpha(theme.palette.primary.main, 0.05),
                  },
                }}
                onClick={() => handleSort('name')}
              >
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Typography variant="body2" fontWeight={600}>
                    Skill Name
                  </Typography>
                  <Box sx={{ width: 20, display: 'flex', alignItems: 'center' }}>
                    {sortBy === 'name' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUpwardIcon fontSize="small" />
                      ) : (
                        <ArrowDownwardIcon fontSize="small" />
                      )
                    ) : (
                      <Box
                        component="span"
                        sx={{
                          opacity: 0,
                          transition: 'opacity 0.2s',
                          '.MuiTableCell-root:hover &': { opacity: 0.3 },
                        }}
                      >
                        <ArrowUpwardIcon fontSize="small" />
                      </Box>
                    )}
                  </Box>
                </Stack>
              </TableCell>
              <TableCell
                sx={{
                  width: '25%',
                  cursor: 'pointer',
                  userSelect: 'none',
                  '&:hover': {
                    bgcolor: alpha(theme.palette.primary.main, 0.05),
                  },
                }}
                onClick={() => handleSort('category')}
              >
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Typography variant="body2" fontWeight={600}>
                    Category
                  </Typography>
                  <Box sx={{ width: 20, display: 'flex', alignItems: 'center' }}>
                    {sortBy === 'category' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUpwardIcon fontSize="small" />
                      ) : (
                        <ArrowDownwardIcon fontSize="small" />
                      )
                    ) : (
                      <Box
                        component="span"
                        sx={{
                          opacity: 0,
                          transition: 'opacity 0.2s',
                          '.MuiTableCell-root:hover &': { opacity: 0.3 },
                        }}
                      >
                        <ArrowUpwardIcon fontSize="small" />
                      </Box>
                    )}
                  </Box>
                </Stack>
              </TableCell>
              <TableCell
                sx={{
                  width: '20%',
                  cursor: 'pointer',
                  userSelect: 'none',
                  '&:hover': {
                    bgcolor: alpha(theme.palette.primary.main, 0.05),
                  },
                }}
                onClick={() => handleSort('proficiency')}
              >
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Typography variant="body2" fontWeight={600}>
                    Proficiency
                  </Typography>
                  <Box sx={{ width: 20, display: 'flex', alignItems: 'center' }}>
                    {sortBy === 'proficiency' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUpwardIcon fontSize="small" />
                      ) : (
                        <ArrowDownwardIcon fontSize="small" />
                      )
                    ) : (
                      <Box
                        component="span"
                        sx={{
                          opacity: 0,
                          transition: 'opacity 0.2s',
                          '.MuiTableCell-root:hover &': { opacity: 0.3 },
                        }}
                      >
                        <ArrowUpwardIcon fontSize="small" />
                      </Box>
                    )}
                  </Box>
                </Stack>
              </TableCell>
              <TableCell
                sx={{
                  width: '15%',
                  cursor: 'pointer',
                  userSelect: 'none',
                  '&:hover': {
                    bgcolor: alpha(theme.palette.primary.main, 0.05),
                  },
                }}
                onClick={() => handleSort('status')}
              >
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Typography variant="body2" fontWeight={600}>
                    Status
                  </Typography>
                  <Box sx={{ width: 20, display: 'flex', alignItems: 'center' }}>
                    {sortBy === 'status' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUpwardIcon fontSize="small" />
                      ) : (
                        <ArrowDownwardIcon fontSize="small" />
                      )
                    ) : (
                      <Box
                        component="span"
                        sx={{
                          opacity: 0,
                          transition: 'opacity 0.2s',
                          '.MuiTableCell-root:hover &': { opacity: 0.3 },
                        }}
                      >
                        <ArrowUpwardIcon fontSize="small" />
                      </Box>
                    )}
                  </Box>
                </Stack>
              </TableCell>
              <TableCell align="right" sx={{ width: 80 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedItems.map((item) => {
              const isEditing = editingId === item.version.canonical_id;
              const isSelected = selectedIds.has(item.version.canonical_id);

              return (
                <TableRow
                  key={item.version.canonical_id}
                  hover
                  selected={isSelected}
                  sx={{
                    bgcolor: item.isNew
                      ? alpha(theme.palette.success.main, 0.08)
                      : item.hasChanges
                      ? alpha(theme.palette.warning.main, 0.08)
                      : undefined,
                  }}
                >
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={isSelected}
                      onChange={() => handleSelectOne(item.version.canonical_id)}
                      disabled={loading}
                    />
                  </TableCell>

                  {/* Skill Name */}
                  <TableCell>
                    {isEditing ? (
                      <TextField
                        size="small"
                        fullWidth
                        value={editingData.skill_name || ''}
                        onChange={(e) =>
                          setEditingData((prev) => ({ ...prev, skill_name: e.target.value }))
                        }
                      />
                    ) : (
                      <Typography variant="body2">{item.data.skill_name}</Typography>
                    )}
                  </TableCell>

                  {/* Category */}
                  <TableCell>
                    {isEditing ? (
                      <Select
                        size="small"
                        fullWidth
                        value={editingData.category || ''}
                        onChange={(e) =>
                          setEditingData((prev) => ({ ...prev, category: e.target.value }))
                        }
                      >
                        <MenuItem value="">None</MenuItem>
                        {categories.map((cat) => (
                          <MenuItem key={cat} value={cat}>
                            {cat}
                          </MenuItem>
                        ))}
                      </Select>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        {item.data.category || '—'}
                      </Typography>
                    )}
                  </TableCell>

                  {/* Proficiency */}
                  <TableCell>
                    {isEditing ? (
                      <Select
                        size="small"
                        fullWidth
                        value={editingData.proficiency || ''}
                        onChange={(e) =>
                          setEditingData((prev) => ({ ...prev, proficiency: e.target.value }))
                        }
                      >
                        <MenuItem value="">None</MenuItem>
                        {proficiencies.map((prof) => (
                          <MenuItem key={prof} value={prof}>
                            {prof}
                          </MenuItem>
                        ))}
                      </Select>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        {item.data.proficiency || '—'}
                      </Typography>
                    )}
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    {item.isNew && (
                      <Chip label="NEW" size="small" color="success" sx={{ height: 20 }} />
                    )}
                    {item.hasChanges && (
                      <Chip label="CHANGED" size="small" color="warning" sx={{ height: 20 }} />
                    )}
                  </TableCell>

                  {/* Actions */}
                  <TableCell align="right">
                    {isEditing ? (
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Save">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => handleSaveEdit(item)}
                          >
                            <CheckIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Cancel">
                          <IconButton size="small" onClick={handleCancelEdit}>
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    ) : (
                      <IconButton
                        size="small"
                        onClick={(e) => handleMenuOpen(e, item.version.canonical_id)}
                      >
                        <MoreVertIcon fontSize="small" />
                      </IconButton>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Pagination */}
      <TablePagination
        component="div"
        count={filteredItems.length}
        page={page}
        onPageChange={handleChangePage}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={handleChangeRowsPerPage}
        rowsPerPageOptions={[25, 50, 100]}
      />

      {/* Context Menu */}
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
        <MenuItem onClick={() => handleMenuAction('edit')}>
          <ListItemIcon>
            <EditIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Edit</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleMenuAction('delete')}>
          <ListItemIcon>
            <DeleteIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
        {mergedItems.find((i) => i.version.canonical_id === menuItemId)?.hasDraft && (
          <MenuItem onClick={() => handleMenuAction('accept')}>
            <ListItemIcon>
              <CheckIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Accept Draft</ListItemText>
          </MenuItem>
        )}
        {mergedItems.find((i) => i.version.canonical_id === menuItemId)?.hasDraft && (
          <MenuItem onClick={() => handleMenuAction('reject')}>
            <ListItemIcon>
              <CloseIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Reject Draft</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {/* Bulk Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={showBulkDeleteDialog}
        onClose={handleBulkDeleteCancel}
        onConfirm={handleBulkDeleteConfirm}
        title="Delete Selected Skills"
        description={`Are you sure you want to delete ${selectedCount} skill${selectedCount !== 1 ? 's' : ''}? This action cannot be undone.`}
      />
    </Box>
  );
};

export default SkillsTableView;
