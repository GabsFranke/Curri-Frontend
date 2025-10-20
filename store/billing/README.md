# Billing Store Implementation

This directory contains the billing store implementation for managing user balance and billing-related state in the frontend.

## Files Created

### 1. `billingStore.ts`
Zustand store for managing billing state with the following features:
- **State Management**: Tracks balance (in cents), loading state, and errors
- **Actions**:
  - `fetchBalance()`: Fetches current balance from the backend API
  - `updateBalance(newBalanceCents)`: Updates balance directly (useful after purchases)
  - `reset()`: Resets store to initial state

### 2. `billing.types.ts` (in `frontend/types/`)
TypeScript type definitions for billing-related data:
- `Transaction`: Transaction history item
- `TransactionType`: Enum for transaction types (PURCHASE, DEDUCTION, REFUND, etc.)
- `BillingConfigDto`: Billing configuration including funding options
- `CreateCheckoutDto`: Request DTO for creating Paddle checkout
- `CreateCheckoutResponse`: Response containing checkout URL

### 3. API Client Methods (in `frontend/lib/apiClient.ts`)
Added the following API methods:
- `getBalance()`: Fetch current user balance
- `getTransactions(limit, offset, type?)`: Fetch transaction history with pagination
- `getBillingConfig()`: Fetch billing configuration and funding options
- `createCheckout(data)`: Create Paddle checkout session

## Usage Examples

### Using the Store Directly

#### Fetching Balance
```typescript
import { useBillingStore } from "@/store/billingStore";

function BalanceComponent() {
  const { balanceCents, isLoading, error, fetchBalance } = useBillingStore();

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return <div>Balance: ${(balanceCents || 0) / 100}</div>;
}
```

### Using the API Client Hook

The billing methods are also available through the `useApiClient` hook, which provides automatic authentication handling:

```typescript
import { useApiClient } from "@/hooks/useApiClient";

function BillingComponent() {
  const { getBalance, getTransactions, getBillingConfig, createCheckout } = useApiClient();
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    async function loadBalance() {
      try {
        const { balanceCents } = await getBalance();
        setBalance(balanceCents);
      } catch (error) {
        console.error("Failed to load balance:", error);
      }
    }
    loadBalance();
  }, [getBalance]);

  return <div>Balance: ${(balance || 0) / 100}</div>;
}
```

### Updating Balance After Purchase
```typescript
import { useBillingStore } from "@/store/billingStore";
import { createCheckout } from "@/lib/apiClient";

async function handlePurchase(priceId: string) {
  const { checkoutUrl } = await createCheckout({ priceId });
  
  // Redirect to Paddle checkout
  window.location.href = checkoutUrl;
  
  // After successful payment (webhook will update backend),
  // refresh balance
  const { fetchBalance } = useBillingStore.getState();
  await fetchBalance();
}
```

### Fetching Transaction History

#### Using API Client directly
```typescript
import { getTransactions } from "@/lib/apiClient";

async function loadTransactions() {
  const transactions = await getTransactions(50, 0);
  console.log(transactions);
}
```

#### Using the hook (recommended)
```typescript
import { useApiClient } from "@/hooks/useApiClient";

function TransactionHistory() {
  const { getTransactions } = useApiClient();
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    async function loadTransactions() {
      try {
        const data = await getTransactions(50, 0);
        setTransactions(data);
      } catch (error) {
        console.error("Failed to load transactions:", error);
      }
    }
    loadTransactions();
  }, [getTransactions]);

  return (
    <ul>
      {transactions.map(tx => (
        <li key={tx.id}>{tx.description}: ${tx.amount_cents / 100}</li>
      ))}
    </ul>
  );
}
```

## Testing

Unit tests are located in `__tests__/billingStore.test.ts` and cover:
- Initial state verification
- Balance fetching (success and error cases)
- Loading state management
- Direct balance updates
- Store reset functionality

Run tests with:
```bash
npm test -- billingStore.test.ts --no-watch
```

## Integration with Backend

The store integrates with the following backend endpoints:
- `GET /api/v1/billing/balance` - Get current balance
- `GET /api/v1/billing/transactions` - Get transaction history
- `GET /api/v1/billing/config` - Get billing configuration
- `POST /api/v1/paddle/checkout` - Create Paddle checkout session

All endpoints require JWT authentication via Auth0.

## State Management Pattern

The store follows the established patterns in the codebase:
- Uses Zustand with Immer middleware for immutable updates
- Implements async actions with proper loading/error state management
- Includes logging for debugging
- Follows the same structure as other stores (chatStore, profileStore)

## Next Steps

This implementation completes Task 7 of the Paddle Billing Integration spec. The next tasks will:
- Task 8: Implement frontend balance display components
- Task 9: Implement frontend purchase interface
- Task 10: Implement subscription management UI
