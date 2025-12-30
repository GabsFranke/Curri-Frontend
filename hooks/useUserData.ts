import { useUser } from '@auth0/nextjs-auth0';
import useSWR from 'swr';
import { useBillingStore } from '@/store/billingStore';
import { swrArrayFetcher } from '@/lib/swrFetchers';
import { useEffect } from 'react';

interface ProfileSection {
  id: string;
  sectionType: string;
}

/**
 * Reusable hook for accessing user data across the application.
 * Combines Auth0 user, billing balance, and profile sections.
 * 
 * @returns User data including auth status, credit balance, and profile sections
 */
export function useUserData() {
  const { user: auth0User, isLoading: isAuthLoading } = useUser();
  const { balanceCents, isLoading: isBalanceLoading, fetchBalance } = useBillingStore();

  // Fetch profile sections
  const { data: profileSections, error: profileError, isLoading: isProfileLoading } = useSWR<ProfileSection[]>(
    auth0User ? '/api/v1/users/me/profile/sections' : null,
    async (url: string) => {
      const data = await swrArrayFetcher(url);
      return data as ProfileSection[];
    },
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: false,
    }
  );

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
    
    // Profile sections
    profileSections: profileSections || [],
    hasProfile: (profileSections?.length || 0) > 0,
    isProfileLoading,
    profileError,
    
    // Combined loading state
    isLoading: isAuthLoading || isBalanceLoading || isProfileLoading,
  };
}
