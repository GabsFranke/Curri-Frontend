# API Client Modules

This directory contains modularized API client functions organized by domain.

## Structure

- **client.ts** - Core axios instance, interceptors, error handling, and auth token management
- **agent.ts** - AI agent and chat-related APIs
- **billing.ts** - Billing, transactions, and balance APIs
- **subscription.ts** - Subscription management APIs
- **cv.ts** - CV metadata, content, and application tracking APIs
- **profile.ts** - User profile and profile section APIs
- **templates.ts** - CV template APIs
- **models.ts** - LLM model configuration APIs
- **testing.ts** - Testing and development APIs
- **index.ts** - Barrel export for convenient imports

## Usage

### Recommended (Modular)

```typescript
import { axiosInstance, ApiError } from '@/lib/api';
import { fetchUserProfile, bulkUpdateExperience } from '@/lib/api';
import { fetchCvs, createApplication } from '@/lib/api';
```

### Legacy (Backward Compatible)

```typescript
import { fetchUserProfile, fetchCvs } from '@/lib/apiClient';
```

The original `apiClient.ts` now re-exports everything from this modular structure for backward compatibility.

## Benefits

- **Better organization** - Related functions grouped by domain
- **Easier navigation** - Find APIs by feature area
- **Improved maintainability** - Smaller, focused files
- **Tree-shaking friendly** - Import only what you need
- **Type safety** - All types co-located with their APIs
