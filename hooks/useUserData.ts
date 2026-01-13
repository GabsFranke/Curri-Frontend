import { useUser } from '@auth0/nextjs-auth0';
import { useBillingStore } from '@/store/billingStore';
import { useEffect } from 'react';

/**
 * Reusable hook for accessing user data across the application.
 * Combines Auth0 user and billing balance.
 * 
 * @returns User data including auth status and credit balance
 */
export function useUserData() {
  const { user: auth0User, isLoading: isAuthLoading } = useUser();
  const { balanceCents, isLoading: isBalanceLoading, fetchBalance } = useBillingStore();

  // Fetch balance on mount if not already loaded
  useEffect(() => {
    if (auth0User && balanceCents === null && !isBalanceLoading) {
      fetchBalance();
    }
  }, [auth0User, balanceCents, isBalanceLoading, fetchBalance]);

  // Balance is stored in cents, keep it as-is for display
  // Components should use formatCurrency() to display it properly
  const creditBalance = balanceCents !== null ? balanceCents : 0;

  return {
    // Auth state
    user: auth0User,
    isAuthLoading,
    
    // Credit balance (in cents - use formatCurrency to display)
    creditBalance,
    balanceCents,
    isBalanceLoading,
    
    // Profile sections - deprecated, always return empty
    // Use useSection hook to check individual sections instead
    profileSections: [],
    hasProfile: false,
    isProfileLoading: false,
    profileError: undefined,
    
    // Combined loading state
    isLoading: isAuthLoading || isBalanceLoading,
  };
}
