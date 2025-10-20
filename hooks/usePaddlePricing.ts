import { useState, useEffect, useMemo } from "react";
import { getPaddleInstance } from "@/lib/paddle";

interface LocalizedPrice {
  priceId: string;
  formattedTotal: string;
  currencyCode: string;
  subtotal: string;
  tax: string;
  total: string;
}

interface UsePaddlePricingReturn {
  prices: LocalizedPrice[];
  isLoading: boolean;
  error: string | null;
}

interface UsePaddlePricingOptions {
  /**
   * Optional customer IP address for more accurate location detection.
   * If not provided, Paddle.js will detect location from the browser's IP.
   */
  customerIpAddress?: string;
  /**
   * Optional customer email for personalized pricing (if configured in Paddle).
   */
  customerEmail?: string;
  /**
   * Optional address for tax calculation.
   */
  address?: {
    countryCode?: string;
    postalCode?: string;
  };
}

/**
 * Hook to fetch localized prices using Paddle.js Price Preview API.
 *
 * Location Detection:
 * - By default, Paddle.js automatically detects the user's location from their browser IP
 * - You can optionally pass customerIpAddress for server-side IP detection
 * - You can pass address.countryCode for explicit country targeting
 *
 * @param priceIds - Array of Paddle price IDs to fetch pricing for.
 * @param options - Optional configuration for location and customer data.
 * @returns Object with prices, loading state, and error state.
 */
export function usePaddlePricing(
  priceIds: string[],
  options?: UsePaddlePricingOptions
): UsePaddlePricingReturn {
  const [prices, setPrices] = useState<LocalizedPrice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stable representation of priceIds to prevent unnecessary re-fetches
  const priceIdsKey = useMemo(() => JSON.stringify(priceIds), [priceIds]);

  useEffect(() => {
    // Skips fetching if no price IDs are provided
    if (!priceIds || priceIds.length === 0) {
      setIsLoading(false);
      setPrices([]);
      return;
    }

    const fetchPrices = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const paddle = await getPaddleInstance();
        if (!paddle) {
          throw new Error("Paddle.js not initialized");
        }

        const items = priceIds.map((priceId) => ({
          priceId,
          quantity: 1,
        }));

        // Build the price preview request with optional location data
        const pricePreviewRequest: {
          items: { priceId: string; quantity: number }[];
          customerIpAddress?: string;
          customer?: { email: string };
          address?: { countryCode: string; postalCode?: string };
        } = { items };

        // Add optional customer IP for server-side location detection
        if (options?.customerIpAddress) {
          pricePreviewRequest.customerIpAddress = options.customerIpAddress;
        }

        // Add optional customer email
        if (options?.customerEmail) {
          pricePreviewRequest.customer = {
            email: options.customerEmail,
          };
        }

        // Add optional address for explicit location/tax calculation
        // Note: Paddle requires countryCode to be present if address is provided
        if (options?.address?.countryCode) {
          pricePreviewRequest.address = {
            countryCode: options.address.countryCode,
            postalCode: options.address.postalCode,
          };
        }

        console.log(
          "[usePaddlePricing] Fetching prices with request:",
          pricePreviewRequest
        );
        const pricePreviewResult = await paddle.PricePreview(
          pricePreviewRequest
        );

        // Associate the preview results back with their original price IDs
        // The response structure has data.details.lineItems with formatted totals
        const mappedPrices = pricePreviewResult.data.details.lineItems.map(
          (
            item: {
              formattedTotals?: { total?: string };
              totals?: {
                total?: string;
                currencyCode?: string;
                subtotal?: string;
                tax?: string;
              };
            },
            index: number
          ): LocalizedPrice => ({
            priceId: priceIds[index], // Assuming the order is preserved
            formattedTotal:
              item.formattedTotals?.total || item.totals?.total || "0",
            currencyCode: item.totals?.currencyCode || "USD",
            subtotal: item.totals?.subtotal || "0",
            tax: item.totals?.tax || "0",
            total: item.totals?.total || "0",
          })
        );
        setPrices(mappedPrices);
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "An unknown error occurred while fetching prices.";
        setError(errorMessage);
        console.error("[usePaddlePricing] Error:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPrices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priceIdsKey]); // Use stable string representation

  return { prices, isLoading, error };
}
