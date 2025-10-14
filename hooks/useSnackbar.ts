import { useUiStore } from "@/store/uiStore";

/**
 * Custom hook for displaying snackbar notifications.
 * This hook centralizes snackbar logic and integrates with the global UI store.
 *
 * @returns {object} An object containing the `showSnackbar` function.
 */
export const useSnackbar = () => {
  // Get the showSnackbar action from the global UI store
  const showSnackbar = useUiStore((state) => state.showSnackbar);

  return {
    showSnackbar,
  };
};
