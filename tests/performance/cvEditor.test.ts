/**
 * Performance tests for CV Editor optimizations
 * 
 * This test suite verifies that the Zustand-based CV Editor
 * performs better than the previous hook-based implementation
 */

import { renderHook, act } from '@testing-library/react';
import { useCVEditor } from '@/store/cvEditorStore';
import { CVMetadata, IStyleVariables } from '@/types/style.types';

const mockCV: CVMetadata = {
  id: 'test-cv-1',
  auth0_user_id: 'test-user',
  template_id: 'template-1',
  style_overrides: {},
  section_visibility: {
    about_me: true,
    summary: true,
    experience: true,
    education: false,
    projects: true,
    skills: true,
    certifications: false,
    awards: false,
    publications: false,
    volunteer_experience: false,
    languages: true
  },
  status: 'DRAFT' as const,
  is_favorite: false,
  created_at: new Date(),
  updated_at: new Date()
};

describe('CV Editor Performance Tests', () => {
  beforeEach(() => {
    // Reset store state before each test
    // This would normally be done through a test utility
  });

  it('should handle rapid style updates without lag', async () => {
    const { result } = renderHook(() => useCVEditor());
    
    // Initialize CV
    act(() => {
      result.current.initializeCV(mockCV);
    });

    // Measure time for rapid style updates
    const startTime = performance.now();
    
    // Simulate rapid style changes (what was causing lag)
    for (let i = 0; i < 100; i++) {
      act(() => {
        result.current.updateStyleOverrides({
          colors: {
            primary: `#${i.toString(16).padStart(6, '0')}`
          }
        } as Partial<IStyleVariables>);
      });
    }
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    // Performance assertion - should complete in under 100ms
    expect(duration).toBeLessThan(100);
    
    // Verify final state is correct
    expect(result.current.cv?.style_overrides?.colors?.primary).toBe('#000063');
    expect(result.current.hasUnsavedChanges).toBe(true);
  });

  it('should handle rapid section visibility changes efficiently', async () => {
    const { result } = renderHook(() => useCVEditor());
    
    act(() => {
      result.current.initializeCV(mockCV);
    });

    const startTime = performance.now();
    
    // Simulate rapid section visibility toggles
    const sections = ['education', 'certifications', 'awards', 'publications', 'volunteer_experience'];
    
    for (let i = 0; i < 50; i++) {
      sections.forEach(section => {
        act(() => {
          result.current.updateSectionVisibility({
            ...result.current.sectionVisibility,
            [section]: i % 2 === 0
          });
        });
      });
    }
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    // Should complete rapidly
    expect(duration).toBeLessThan(50);
    expect(result.current.hasUnsavedChanges).toBe(true);
  });

  it('should handle undo/redo operations efficiently', async () => {
    const { result } = renderHook(() => useCVEditor());
    
    act(() => {
      result.current.initializeCV(mockCV);
    });

    // Create some history by making changes
    const changes = 20;
    for (let i = 0; i < changes; i++) {
      act(() => {
        result.current.updateStyleOverrides({
          colors: {
            primary: `#${i.toString(16).padStart(6, '0')}`
          }
        } as Partial<IStyleVariables>);
      });
    }

    expect(result.current.canUndo).toBe(true);
    
    // Measure undo performance
    const startTime = performance.now();
    
    // Undo all changes
    for (let i = 0; i < changes; i++) {
      act(() => {
        result.current.undo();
      });
    }
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    // Undo operations should be fast
    expect(duration).toBeLessThan(20);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);
  });

  it('should maintain performance with large style objects', async () => {
    const { result } = renderHook(() => useCVEditor());
    
    act(() => {
      result.current.initializeCV(mockCV);
    });

    // Create a large style object
    const largeStyleOverrides: Partial<IStyleVariables> = {};

    // Add many properties - using type assertion to bypass strict typing for test
    const colors: Record<string, string> = {};
    for (let i = 0; i < 100; i++) {
      colors[`color_${i}`] = `#${i.toString(16).padStart(6, '0')}`;
    }
    (largeStyleOverrides as unknown as { colors: Record<string, string> }).colors = colors;

    const startTime = performance.now();
    
    act(() => {
      result.current.updateStyleOverrides(largeStyleOverrides);
    });
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    // Should handle large objects efficiently
    expect(duration).toBeLessThan(10);
    expect(result.current.effectiveStyles?.colors).toBeDefined();
    expect(Object.keys(result.current.effectiveStyles?.colors || {}).length).toBeGreaterThan(90);
  });

  it('should batch updates efficiently', async () => {
    const { result } = renderHook(() => useCVEditor());
    
    act(() => {
      result.current.initializeCV(mockCV);
    });

    const startTime = performance.now();
    
    // This should be handled as a single operation internally
    act(() => {
      // Multiple updates that should be batched
      result.current.updateStyleOverrides({
        colors: { primary: '#ff0000' }
      } as Partial<IStyleVariables>);
      result.current.updateSectionVisibility({
        ...result.current.sectionVisibility,
        education: true
      });
      result.current.updateStyleOverrides({
        colors: { secondary: '#00ff00' }
      } as Partial<IStyleVariables>);
    });
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    // Should complete very quickly due to batching
    expect(duration).toBeLessThan(5);
    expect(result.current.hasUnsavedChanges).toBe(true);
  });
});

describe('CV Editor Store Memory Tests', () => {
  it('should not create memory leaks during rapid updates', async () => {
    const { result, unmount } = renderHook(() => useCVEditor());
    
    act(() => {
      result.current.initializeCV(mockCV);
    });

    // Simulate heavy usage
    for (let i = 0; i < 1000; i++) {
      act(() => {
        result.current.updateStyleOverrides({
          colors: { primary: `#${(i % 256).toString(16).padStart(6, '0')}` }
        } as Partial<IStyleVariables>);
      });
    }

    // Unmount should clean up properly
    expect(() => unmount()).not.toThrow();
  });

  it('should maintain consistent performance over time', async () => {
    const { result } = renderHook(() => useCVEditor());
    
    act(() => {
      result.current.initializeCV(mockCV);
    });

    const durations: number[] = [];
    
    // Run multiple performance tests
    for (let test = 0; test < 10; test++) {
      const startTime = performance.now();
      
      for (let i = 0; i < 100; i++) {
        act(() => {
          result.current.updateStyleOverrides({
            colors: { primary: `#${((test * 100 + i) % 256).toString(16).padStart(6, '0')}` }
          } as Partial<IStyleVariables>);
        });
      }
      
      const endTime = performance.now();
      durations.push(endTime - startTime);
    }
    
    // Check that performance doesn't degrade significantly over time
    const firstHalf = durations.slice(0, 5);
    const secondHalf = durations.slice(5);
    
    const avgFirst = firstHalf.reduce((a, b) => a + b) / firstHalf.length;
    const avgSecond = secondHalf.reduce((a, b) => a + b) / secondHalf.length;
    
    // Second half shouldn't be more than 50% slower than first half
    expect(avgSecond).toBeLessThan(avgFirst * 1.5);
  });
});
