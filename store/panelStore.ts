import { create } from "zustand";

interface PanelStore {
  activePanel: string | null;
  highlightedPanel: string | null;
  selectedTemplateId: string | null;
  isPanelOpen: (panelId: string) => boolean;
  togglePanel: (panelId: string) => void;
  setActivePanel: (panelId: string | null) => void;
  setHighlightedPanel: (panelId: string | null) => void;
  setSelectedTemplateId: (templateId: string) => void;
  closePanels: () => void;
}

export const usePanelStore = create<PanelStore>((set, get) => ({
  activePanel: null,
  highlightedPanel: null,
  selectedTemplateId: null,
  isPanelOpen: (panelId: string) => get().activePanel === panelId,
  togglePanel: (panelId: string) => {
    set((state) => ({
      activePanel: state.activePanel === panelId ? null : panelId,
      highlightedPanel: null, // Clear highlight when a panel is toggled
    }));
  },
  setActivePanel: (panelId: string | null) => {
    set({ activePanel: panelId, highlightedPanel: null });
  },
  setHighlightedPanel: (panelId: string | null) => {
    set({ highlightedPanel: panelId });
    // The highlight will persist until the user interacts with the panel.
  },
  setSelectedTemplateId: (templateId: string) => {
    set({ selectedTemplateId: templateId });
  },
  closePanels: () => {
    set({ activePanel: null });
  },
}));
