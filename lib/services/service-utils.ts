import { ApiError } from "@/lib/http";

/**
 * Wraps a service call with consistent error handling.
 * Re-throws ApiErrors as-is; wraps unknown errors as NETWORK_ERROR.
 */
export async function serviceCall<T>(
  operation: string,
  fn: () => Promise<T>
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(
      error instanceof Error ? error.message : `Failed to ${operation}`,
      undefined,
      "NETWORK_ERROR",
      error
    );
  }
}
