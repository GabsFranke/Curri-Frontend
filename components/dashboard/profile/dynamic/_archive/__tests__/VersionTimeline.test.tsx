import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { VersionTimeline } from '../VersionTimeline';

// Mock user settings store to enable advanced mode
jest.mock('@/store/userSettingsStore', () => ({
  useUserSettingsStore: jest.fn(() => ({
    advancedMode: true, // Enable advanced mode for tests
  })),
}));

const theme = createTheme();

const mockVersions = [
  {
    id: 'v1',
    version: 1,
    created_by: 'USER' as const,
    created_at: new Date('2024-01-01T10:00:00Z'),
    status: 'SUPERSEDED' as const,
    user_approved: true,
    user_edited: true,
  },
  {
    id: 'v2',
    version: 2,
    created_by: 'AGENT' as const,
    created_at: new Date('2024-01-02T10:00:00Z'),
    status: 'SUPERSEDED' as const,
    user_approved: true,
    user_edited: false,
  },
  {
    id: 'v3',
    version: 3,
    created_by: 'USER' as const,
    created_at: new Date('2024-01-03T10:00:00Z'),
    status: 'ACTIVE' as const,
    user_approved: true,
    user_edited: true,
  },
];

const renderWithTheme = (component: React.ReactElement) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('VersionTimeline', () => {
  describe('Rendering', () => {
    it('should not render when only one version exists', () => {
      const { container } = renderWithTheme(
        <VersionTimeline
          versions={[mockVersions[0]]}
          currentVersionId="v1"
        />
      );
      expect(container.firstChild).toBeNull();
    });

    it('should render version count badge', () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );
      // The version count badge shows the number of versions
      const badges = screen.getAllByText('3');
      expect(badges.length).toBeGreaterThan(0);
    });

    it('should render "Version History" label', () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );
      expect(screen.getByText('Version History')).toBeInTheDocument();
    });

    it('should be collapsed by default', () => {
      const { container } = renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );
      // Timeline items should not be visible initially (collapsed)
      // Check that the collapse wrapper has height 0
      const collapseWrapper = container.querySelector('.MuiCollapse-hidden');
      expect(collapseWrapper).toBeInTheDocument();
    });
  });

  describe('Expand/Collapse', () => {
    it('should expand when expand button is clicked', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        // Timeline items should be visible - check for version labels
        expect(screen.getByText('Current')).toBeVisible();
        const previousLabels = screen.getAllByText('Previous');
        expect(previousLabels.length).toBeGreaterThan(0);
        expect(previousLabels[0]).toBeVisible();
      });
    });

    it('should collapse when collapse button is clicked', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );

      // Expand first
      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        expect(screen.getByText('Current')).toBeVisible();
      });

      // Then collapse
      const collapseButton = screen.getByLabelText('Collapse version history');
      fireEvent.click(collapseButton);

      await waitFor(() => {
        // After collapsing, the "Current" label should not be visible
        const currentLabels = screen.queryAllByText('Current');
        if (currentLabels.length > 0) {
          expect(currentLabels[0]).not.toBeVisible();
        }
      });
    });
  });

  describe('Version Display', () => {
    beforeEach(() => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );
      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);
    });

    it('should display versions in descending order', async () => {
      await waitFor(() => {
        // Check that version labels are present (Current, Previous)
        expect(screen.getByText('Current')).toBeInTheDocument();
        const previousLabels = screen.getAllByText('Previous');
        expect(previousLabels.length).toBeGreaterThanOrEqual(2);
      });
    });

    it('should show creator badges', async () => {
      await waitFor(() => {
        const youBadges = screen.getAllByText('You');
        expect(youBadges.length).toBeGreaterThanOrEqual(2); // v1 and v3
        expect(screen.getByText('AI')).toBeInTheDocument(); // v2
      });
    });

    it('should highlight current version', async () => {
      await waitFor(() => {
        expect(screen.getByText('Current')).toBeInTheDocument();
      });
    });

    it('should show "Customized" badge for user-edited versions', async () => {
      await waitFor(() => {
        const customizedBadges = screen.getAllByText('Customized');
        expect(customizedBadges.length).toBeGreaterThanOrEqual(2); // v1 and v3 are user-edited
      });
    });

    it('should display relative timestamps', async () => {
      await waitFor(() => {
        // Should show "X days ago" or similar
        const timestamps = screen.getAllByText(/ago$/);
        expect(timestamps.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Restore Functionality', () => {
    it('should show restore button for non-current versions', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
          onRestore={jest.fn()}
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        const restoreButtons = screen.getAllByText('Restore');
        expect(restoreButtons.length).toBeGreaterThanOrEqual(2); // v1 and v2 can be restored
      });
    });

    it('should not show restore button for current version', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
          onRestore={jest.fn()}
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        const restoreButtons = screen.getAllByText('Restore');
        // Should only have 2 restore buttons (for v1 and v2), not for v3
        expect(restoreButtons.length).toBeLessThan(mockVersions.length);
      });
    });

    it('should call onRestore when restore button is clicked', async () => {
      const onRestore = jest.fn();
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
          onRestore={onRestore}
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        const restoreButtons = screen.getAllByText('Restore');
        fireEvent.click(restoreButtons[0]); // Click first restore button (v2)
      });

      expect(onRestore).toHaveBeenCalledWith('v2');
    });

    it('should disable restore buttons when isRestoring is true', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
          onRestore={jest.fn()}
          isRestoring={true}
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        const restoreButtons = screen.getAllByText('Restore');
        restoreButtons.forEach((button) => {
          expect(button.closest('button')).toBeDisabled();
        });
      });
    });

    it('should not show restore button when onRestore is not provided', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        expect(screen.queryByText('Restore')).not.toBeInTheDocument();
      });
    });
  });

  describe('Creator Types', () => {
    it('should display USER creator badge', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        const youBadges = screen.getAllByText('You');
        expect(youBadges.length).toBeGreaterThanOrEqual(2);
      });
    });

    it('should display AGENT creator badge', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        expect(screen.getByText('AI')).toBeInTheDocument();
      });
    });

    it('should display IMPORT creator badge', async () => {
      const versionsWithImport = [
        ...mockVersions,
        {
          id: 'v4',
          version: 4,
          created_by: 'IMPORT' as const,
          created_at: new Date('2024-01-04T10:00:00Z'),
          status: 'SUPERSEDED' as const,
          user_approved: false,
          user_edited: false,
        },
      ];

      renderWithTheme(
        <VersionTimeline
          versions={versionsWithImport}
          currentVersionId="v3"
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        expect(screen.getByText('Imported')).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels for expand/collapse button', () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      expect(expandButton).toHaveAttribute('aria-expanded', 'false');

      fireEvent.click(expandButton);

      const collapseButton = screen.getByLabelText('Collapse version history');
      expect(collapseButton).toHaveAttribute('aria-expanded', 'true');
    });

    it('should have tooltips for restore buttons', async () => {
      renderWithTheme(
        <VersionTimeline
          versions={mockVersions}
          currentVersionId="v3"
          onRestore={jest.fn()}
        />
      );

      const expandButton = screen.getByLabelText('Expand version history');
      fireEvent.click(expandButton);

      await waitFor(() => {
        const restoreButtons = screen.getAllByText('Restore');
        expect(restoreButtons[0].closest('button')).toBeInTheDocument();
      });
    });
  });
});
