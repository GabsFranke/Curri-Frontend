import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSnackbar } from '@/hooks/useSnackbar';
import { createCvFromProfile } from '@/lib/api/cv';
import { useSWRConfig } from 'swr';

interface CreateCvOptions {
  jobDescription?: string;
  jobTitle?: string;
  companyName?: string;
  jobPostUrl?: string;
  chatSessionId?: string;
}

interface CreateCvResult {
  success: boolean;
  cvId?: string;
}

/**
 * Hook for creating a CV from user profile
 * 
 * Creates a CV with profile references instead of duplicating data.
 * Essential sections are visible by default.
 * 
 * @example
 * const { create, isCreating } = useCreateCvFromProfile();
 * 
 * const handleCreate = async () => {
 *   const result = await create(templateId, 'My CV');
 *   if (result.success) {
 *     console.log('Created CV:', result.cvId);
 *   }
 * };
 */
export const useCreateCvFromProfile = () => {
  const [isCreating, setIsCreating] = useState(false);
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { mutate } = useSWRConfig();

  const create = async (
    templateId: string,
    cvName: string,
    options?: CreateCvOptions
  ): Promise<CreateCvResult> => {
    setIsCreating(true);
    try {
      const response = await createCvFromProfile({
        cv_name: cvName,
        template_id: templateId,
        job_description: options?.jobDescription,
        job_title: options?.jobTitle,
        company_name: options?.companyName,
        job_post_url: options?.jobPostUrl,
        chat_session_id: options?.chatSessionId,
      });

      const newCvId = response.data.id;

      // Revalidate CV list
      mutate('/api/v1/cvs?page=1&limit=100');

      // Navigate to new CV
      router.push(`/dashboard/my-cvs/${newCvId}`);

      showSnackbar('CV created successfully', 'success');

      return { success: true, cvId: newCvId };
    } catch (error) {
      console.error('Failed to create CV:', error);
      showSnackbar('Failed to create CV', 'error');
      return { success: false };
    } finally {
      setIsCreating(false);
    }
  };

  return { create, isCreating };
};
