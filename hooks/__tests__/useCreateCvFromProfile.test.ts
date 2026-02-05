import { renderHook, act, waitFor } from '@testing-library/react';
import { useCreateCvFromProfile } from '../useCreateCvFromProfile';
import { createCvFromProfile } from '@/lib/api/cv';
import { useRouter } from 'next/navigation';
import { useSnackbar } from '../useSnackbar';
import { useSWRConfig } from 'swr';

// Mock dependencies
jest.mock('@/lib/api/cv');
jest.mock('next/navigation');
jest.mock('../useSnackbar');
jest.mock('swr');

const mockCreateCvFromProfile = createCvFromProfile as jest.MockedFunction<typeof createCvFromProfile>;
const mockPush = jest.fn();
const mockShowSnackbar = jest.fn();
const mockMutate = jest.fn();

describe('useCreateCvFromProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
    
    (useSnackbar as jest.Mock).mockReturnValue({
      showSnackbar: mockShowSnackbar,
    });
    
    (useSWRConfig as jest.Mock).mockReturnValue({
      mutate: mockMutate,
    });
  });

  it('should create CV successfully', async () => {
    const mockCvId = 'cv-123';
    mockCreateCvFromProfile.mockResolvedValue({
      data: { id: mockCvId },
    } as any);

    const { result } = renderHook(() => useCreateCvFromProfile());

    expect(result.current.isCreating).toBe(false);

    let createResult: any;
    await act(async () => {
      createResult = await result.current.create('template-123', 'My CV');
    });

    expect(createResult).toEqual({ success: true, cvId: mockCvId });
    expect(result.current.isCreating).toBe(false);
  });

  it('should call API with correct parameters', async () => {
    mockCreateCvFromProfile.mockResolvedValue({
      data: { id: 'cv-123' },
    } as any);

    const { result } = renderHook(() => useCreateCvFromProfile());

    await act(async () => {
      await result.current.create('template-123', 'My CV', {
        jobDescription: 'Software Engineer',
        jobTitle: 'Senior Developer',
        companyName: 'Tech Corp',
        jobPostUrl: 'https://example.com/job',
        chatSessionId: 'session-123',
      });
    });

    expect(mockCreateCvFromProfile).toHaveBeenCalledWith({
      cv_name: 'My CV',
      template_id: 'template-123',
      job_description: 'Software Engineer',
      job_title: 'Senior Developer',
      company_name: 'Tech Corp',
      job_post_url: 'https://example.com/job',
      chat_session_id: 'session-123',
    });
  });

  it('should navigate to new CV page', async () => {
    const mockCvId = 'cv-123';
    mockCreateCvFromProfile.mockResolvedValue({
      data: { id: mockCvId },
    } as any);

    const { result } = renderHook(() => useCreateCvFromProfile());

    await act(async () => {
      await result.current.create('template-123', 'My CV');
    });

    expect(mockPush).toHaveBeenCalledWith(`/dashboard/my-cvs/${mockCvId}`);
  });

  it('should show success snackbar', async () => {
    mockCreateCvFromProfile.mockResolvedValue({
      data: { id: 'cv-123' },
    } as any);

    const { result } = renderHook(() => useCreateCvFromProfile());

    await act(async () => {
      await result.current.create('template-123', 'My CV');
    });

    expect(mockShowSnackbar).toHaveBeenCalledWith('CV created successfully', 'success');
  });

  it('should revalidate CV list', async () => {
    mockCreateCvFromProfile.mockResolvedValue({
      data: { id: 'cv-123' },
    } as any);

    const { result } = renderHook(() => useCreateCvFromProfile());

    await act(async () => {
      await result.current.create('template-123', 'My CV');
    });

    expect(mockMutate).toHaveBeenCalledWith('/api/v1/cvs?page=1&limit=100');
  });

  it('should handle API errors', async () => {
    const mockError = new Error('API Error');
    mockCreateCvFromProfile.mockRejectedValue(mockError);

    const { result } = renderHook(() => useCreateCvFromProfile());

    let createResult: any;
    await act(async () => {
      createResult = await result.current.create('template-123', 'My CV');
    });

    expect(createResult).toEqual({ success: false });
    expect(result.current.isCreating).toBe(false);
  });

  it('should show error snackbar on failure', async () => {
    mockCreateCvFromProfile.mockRejectedValue(new Error('API Error'));

    const { result } = renderHook(() => useCreateCvFromProfile());

    await act(async () => {
      await result.current.create('template-123', 'My CV');
    });

    expect(mockShowSnackbar).toHaveBeenCalledWith('Failed to create CV', 'error');
  });

  it('should not navigate on error', async () => {
    mockCreateCvFromProfile.mockRejectedValue(new Error('API Error'));

    const { result } = renderHook(() => useCreateCvFromProfile());

    await act(async () => {
      await result.current.create('template-123', 'My CV');
    });

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('should set loading state correctly', async () => {
    let resolveCreate: any;
    const createPromise = new Promise((resolve) => {
      resolveCreate = resolve;
    });
    mockCreateCvFromProfile.mockReturnValue(createPromise as any);

    const { result } = renderHook(() => useCreateCvFromProfile());

    expect(result.current.isCreating).toBe(false);

    act(() => {
      result.current.create('template-123', 'My CV');
    });

    await waitFor(() => {
      expect(result.current.isCreating).toBe(true);
    });

    await act(async () => {
      resolveCreate({ data: { id: 'cv-123' } });
      await createPromise;
    });

    await waitFor(() => {
      expect(result.current.isCreating).toBe(false);
    });
  });

  it('should handle optional parameters', async () => {
    mockCreateCvFromProfile.mockResolvedValue({
      data: { id: 'cv-123' },
    } as any);

    const { result } = renderHook(() => useCreateCvFromProfile());

    await act(async () => {
      await result.current.create('template-123', 'My CV');
    });

    expect(mockCreateCvFromProfile).toHaveBeenCalledWith({
      cv_name: 'My CV',
      template_id: 'template-123',
      job_description: undefined,
      job_title: undefined,
      company_name: undefined,
      job_post_url: undefined,
      chat_session_id: undefined,
    });
  });
});
