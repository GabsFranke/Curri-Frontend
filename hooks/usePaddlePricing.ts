import { useState, useEffect } from "react";
import { getPaddleInstance } from "@/lib/paddle";
import type { PricePreviewItem } from "@paddle/paddle-js";

interface UsePaddlePricingReturn {
  prices: (PricePreviewItem & { priceId: string })[];
  isLoading: boolean;
  error: string | null;
}

/**
 * Hook to fetch localized prices using Paddle.js Price Preview API.
 * @param priceIds - Array of Paddle price IDs to fetch pricing for.
 * @returns Object with prices, loading state, and error state.
 */
export function usePaddlePricing(priceIds: string[]): UsePaddlePricingReturn {
  const [prices, setPrices] = useState<
    (PricePreviewItem & { priceId: string })[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

        const pricePreviewResult = await paddle.PricePreview({ items });

        // Associate the preview results back with their original price IDs
        const mappedPrices = pricePreviewResult.data.details.lineItems.map(
          (item, index) => ({
            ...item,
            priceId: priceIds[index], // Assuming the order is preserved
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
  }, [priceIds]); // Re-run effect if priceIds change

  return { prices, isLoading, error };
}
