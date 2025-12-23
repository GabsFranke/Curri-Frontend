/**
 * Draft Visual States Tests
 * 
 * Tests for the centralized draft visual states configuration.
 */

import { createTheme } from '@mui/material/styles';
import {
  determineVisualState,
  getStateBadgeConfig,
  getCardStyle,
  getStateAriaLabel,
  getStateColor,
  requiresUserAction,
  getStatePriority,
  CREATOR_BADGE_CONFIG,
  BORDER_WIDTHS,
  BACKGROUND_OPACITY,
} from '../draftVisualStates';

describe('draftVisualStates', () => {
  const lightTheme = createTheme({ palette: { mode: 'light' } });
  const darkTheme = createTheme({ palette: { mode: 'dark' } });
  
  describe('determineVisualState', () => {
    it('should return conflict state when item has conflicts', () => {
      const state = determineVisualState(false, true, false, false);
      expect(state).toBe('conflict');
    });
    
    it('should return editing state when item is being edited', () => {
      const state = determineVisualState(false, false, false, true);
      expect(state).toBe('editing');
    });
    
    it('should return draft-agent state for agent-created drafts', () => {
      const state = determineVisualState(true, false, true, false);
      expect(state).toBe('draft-agent');
    });
    
    it('should return draft-user state for user-created drafts', () => {
      const state = determineVisualState(true, false, false, false);
      expect(state).toBe('draft-user');
    });
    
    it('should return active state for normal items', () => {
      const state = determineVisualState(false, false, false, false);
      expect(state).toBe('active');
    });
    
    it('should prioritize conflict over editing', () => {
      const state = determineVisualState(false, true, false, true);
      expect(state).toBe('conflict');
    });
    
    it('should prioritize editing over draft', () => {
      const state = determineVisualState(true, false, true, true);
      expect(state).toBe('editing');
    });
  });
  
  describe('getStateBadgeConfig', () => {
    it('should return conflict badge config', () => {
      const config = getStateBadgeConfig('conflict');
      expect(config).not.toBeNull();
      expect(config?.label).toBe('Conflict');
      expect(config?.color).toBe('error');
      expect(config?.variant).toBe('filled');
    });
    
    it('should return AI suggested badge config', () => {
      const config = getStateBadgeConfig('draft-agent');
      expect(config).not.toBeNull();
      expect(config?.label).toBe('New');
      expect(config?.color).toBe('success');
    });
    
    it('should return unsaved badge config', () => {
      const config = getStateBadgeConfig('draft-user');
      expect(config).not.toBeNull();
      expect(config?.label).toBe('Unsaved');
      expect(config?.color).toBe('warning');
    });
    
    it('should return null for active state', () => {
      const config = getStateBadgeConfig('active');
      expect(config).toBeNull();
    });
    
    it('should return null for editing state', () => {
      const config = getStateBadgeConfig('editing');
      expect(config).toBeNull();
    });
  });
  
  describe('getCardStyle', () => {
    it('should return conflict style with error color', () => {
      const style = getCardStyle('conflict', lightTheme);
      expect(style.border).toBe(BORDER_WIDTHS.conflict + ' solid');
      expect(style.borderColor).toBe(lightTheme.palette.error.main);
      expect(style.bgcolor).toContain('rgba');
    });
    
    it('should return draft-agent style with info color', () => {
      const style = getCardStyle('draft-agent', lightTheme);
      expect(style.border).toBe(BORDER_WIDTHS.draft + ' solid');
      expect(style.borderColor).toBe(lightTheme.palette.info.main);
    });
    
    it('should return draft-user style with warning color', () => {
      const style = getCardStyle('draft-user', lightTheme);
      expect(style.border).toBe(BORDER_WIDTHS.draft + ' solid');
      expect(style.borderColor).toBe(lightTheme.palette.warning.main);
    });
    
    it('should return editing style with primary color', () => {
      const style = getCardStyle('editing', lightTheme);
      expect(style.border).toBe(BORDER_WIDTHS.editing + ' solid');
      expect(style.borderColor).toBe(lightTheme.palette.primary.main);
    });
    
    it('should return active style with divider color', () => {
      const style = getCardStyle('active', lightTheme);
      expect(style.border).toBe(BORDER_WIDTHS.active + ' solid');
      expect(style.borderColor).toBe(lightTheme.palette.divider);
      expect(style.bgcolor).toBe(lightTheme.palette.background.paper);
    });
    
    it('should work with dark theme', () => {
      const style = getCardStyle('draft-agent', darkTheme);
      expect(style.borderColor).toBe(darkTheme.palette.info.main);
      expect(style.bgcolor).toContain('rgba');
    });
    
    it('should include transition property', () => {
      const style = getCardStyle('active', lightTheme);
      expect(style.transition).toContain('ease-in-out');
    });
  });
  
  describe('getStateAriaLabel', () => {
    it('should return descriptive label for conflict', () => {
      const label = getStateAriaLabel('conflict');
      expect(label).toContain('conflict');
      expect(label).toContain('resolved');
    });
    
    it('should return descriptive label for draft-agent', () => {
      const label = getStateAriaLabel('draft-agent');
      expect(label).toContain('AI');
      expect(label).toContain('draft');
    });
    
    it('should return descriptive label for draft-user', () => {
      const label = getStateAriaLabel('draft-user');
      expect(label).toContain('unsaved');
    });
    
    it('should return descriptive label for editing', () => {
      const label = getStateAriaLabel('editing');
      expect(label).toContain('edited');
    });
    
    it('should return descriptive label for active', () => {
      const label = getStateAriaLabel('active');
      expect(label).toContain('active');
    });
  });
  
  describe('getStateColor', () => {
    it('should return error color for conflict', () => {
      const color = getStateColor('conflict', lightTheme);
      expect(color).toBe(lightTheme.palette.error.main);
    });
    
    it('should return info color for draft-agent', () => {
      const color = getStateColor('draft-agent', lightTheme);
      expect(color).toBe(lightTheme.palette.info.main);
    });
    
    it('should return warning color for draft-user', () => {
      const color = getStateColor('draft-user', lightTheme);
      expect(color).toBe(lightTheme.palette.warning.main);
    });
    
    it('should return primary color for editing', () => {
      const color = getStateColor('editing', lightTheme);
      expect(color).toBe(lightTheme.palette.primary.main);
    });
    
    it('should return divider color for active', () => {
      const color = getStateColor('active', lightTheme);
      expect(color).toBe(lightTheme.palette.divider);
    });
  });
  
  describe('requiresUserAction', () => {
    it('should return true for conflict', () => {
      expect(requiresUserAction('conflict')).toBe(true);
    });
    
    it('should return true for draft-agent', () => {
      expect(requiresUserAction('draft-agent')).toBe(true);
    });
    
    it('should return true for draft-user', () => {
      expect(requiresUserAction('draft-user')).toBe(true);
    });
    
    it('should return false for editing', () => {
      expect(requiresUserAction('editing')).toBe(false);
    });
    
    it('should return false for active', () => {
      expect(requiresUserAction('active')).toBe(false);
    });
  });
  
  describe('getStatePriority', () => {
    it('should return highest priority for conflict', () => {
      expect(getStatePriority('conflict')).toBe(1);
    });
    
    it('should return priority 2 for active-pending', () => {
      expect(getStatePriority('active-pending')).toBe(2);
    });
    
    it('should return priority 3 for draft-agent', () => {
      expect(getStatePriority('draft-agent')).toBe(3);
    });
    
    it('should return priority 4 for draft-user', () => {
      expect(getStatePriority('draft-user')).toBe(4);
    });
    
    it('should return priority 5 for editing', () => {
      expect(getStatePriority('editing')).toBe(5);
    });
    
    it('should return lowest priority for active', () => {
      expect(getStatePriority('active')).toBe(6);
    });
    
    it('should have correct priority order', () => {
      const priorities = [
        getStatePriority('conflict'),
        getStatePriority('active-pending'),
        getStatePriority('draft-agent'),
        getStatePriority('draft-user'),
        getStatePriority('editing'),
        getStatePriority('active'),
      ];
      
      // Check that priorities are in ascending order
      for (let i = 1; i < priorities.length; i++) {
        expect(priorities[i]).toBeGreaterThan(priorities[i - 1]);
      }
    });
  });
  
  describe('CREATOR_BADGE_CONFIG', () => {
    it('should have config for USER', () => {
      expect(CREATOR_BADGE_CONFIG.USER).toBeDefined();
      expect(CREATOR_BADGE_CONFIG.USER.label).toBe('You');
      expect(CREATOR_BADGE_CONFIG.USER.color).toBe('primary');
    });
    
    it('should have config for AGENT', () => {
      expect(CREATOR_BADGE_CONFIG.AGENT).toBeDefined();
      expect(CREATOR_BADGE_CONFIG.AGENT.label).toBe('AI');
      expect(CREATOR_BADGE_CONFIG.AGENT.color).toBe('info');
    });
    
    it('should have config for IMPORT', () => {
      expect(CREATOR_BADGE_CONFIG.IMPORT).toBeDefined();
      expect(CREATOR_BADGE_CONFIG.IMPORT.label).toBe('Import');
      expect(CREATOR_BADGE_CONFIG.IMPORT.color).toBe('secondary');
    });
    
    it('should have icon components for all creators', () => {
      expect(CREATOR_BADGE_CONFIG.USER.icon).toBeDefined();
      expect(CREATOR_BADGE_CONFIG.AGENT.icon).toBeDefined();
      expect(CREATOR_BADGE_CONFIG.IMPORT.icon).toBeDefined();
    });
  });
  
  describe('Constants', () => {
    it('should have border widths defined', () => {
      expect(BORDER_WIDTHS.active).toBe('1px');
      expect(BORDER_WIDTHS.draft).toBe('2px');
      expect(BORDER_WIDTHS.conflict).toBe('2px');
      expect(BORDER_WIDTHS.editing).toBe('2px');
    });
    
    it('should have background opacity defined', () => {
      expect(BACKGROUND_OPACITY.draft).toBe(0.05);
      expect(BACKGROUND_OPACITY.conflict).toBe(0.05);
      expect(BACKGROUND_OPACITY.editing).toBe(0.05);
    });
  });
});
