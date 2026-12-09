import { API_CONFIG } from "@/lib/constants";

/**
 * Custom error class for API errors
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * HTTP request options
 */
export interface HttpRequestOptions extends RequestInit {
  params?: Record<string, string>;
  // Next.js specific cache options
  revalidate?: number;
}

/**
 * HTTP Client for making API requests
 * Provides a centralized wrapper around fetch with error handling,
 * URL building, and response parsing
 */
export class HttpClient {
  private baseUrl: string;
  private accessToken?: string;
  private idToken?: string;
  private adminMode: boolean;

  constructor(
    baseUrl: string = API_CONFIG.BASE_URL,
    accessToken?: string,
    idToken?: string,
    adminMode: boolean = false
  ) {
    this.baseUrl = baseUrl;
    this.accessToken = accessToken;
    this.idToken = idToken;
    this.adminMode = adminMode;
  }

  /**
   * Build URL with query parameters
   */
  private buildUrl(endpoint: string, params?: Record<string, string>): string {
    const url = new URL(`${this.baseUrl}${endpoint}`);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value) {
          url.searchParams.append(key, value);
        }
      });
    }

    return url.toString();
  }

  /**
   * Handle API response and errors
   */
  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      const error = await response.json().catch(() => ({
        message: "An unexpected error occurred",
      }));

      // Backend error envelope is { error: "<short code>", message: "<text>" }.
      // Map the human-readable text onto ApiError.message and the short code
      // onto ApiError.code so callers can branch on the code (e.g. "not_found").
      throw new ApiError(
        error.message || error.error || "Request failed",
        response.status,
        error.error,
        error.details
      );
    }

    return response.json();
  }

  /**
   * Make a generic HTTP request
   */
  private async request<T>(
    endpoint: string,
    options: HttpRequestOptions = {}
  ): Promise<T> {
    const { params, revalidate, ...fetchOptions } = options;

    const url = this.buildUrl(endpoint, params);

    const defaultHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Client-Type": "web",
    };

    // Add Authorization header if accessToken is set
    if (this.accessToken) {
      defaultHeaders["Authorization"] = `Bearer ${this.accessToken}`;
    }

    // Add custom header with idToken for identity claims
    if (this.idToken) {
      defaultHeaders["X-ID-Token"] = this.idToken;
    }

    // Elevated access: only attached when the server-side factory determined
    // the caller both opted in (cookie) AND holds a non-none admin tier.
    if (this.adminMode) {
      defaultHeaders["X-Admin-Mode"] = "true";
    }

    const requestOptions: RequestInit = {
      ...fetchOptions,
      headers: {
        ...defaultHeaders,
        ...fetchOptions.headers,
      },
    };

    // Add Next.js specific cache options if provided
    if (revalidate !== undefined) {
      requestOptions.next = { revalidate };
    }

    const response = await fetch(url, requestOptions);
    return this.handleResponse<T>(response);
  }

  /**
   * GET request
   */
  async get<T>(endpoint: string, options?: HttpRequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "GET",
    });
  }

  /**
   * POST request
   */
  async post<T>(
    endpoint: string,
    body?: unknown,
    options?: HttpRequestOptions
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  /**
   * PUT request
   */
  async put<T>(
    endpoint: string,
    body?: unknown,
    options?: HttpRequestOptions
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  /**
   * PATCH request
   */
  async patch<T>(
    endpoint: string,
    body?: unknown,
    options?: HttpRequestOptions
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string, options?: HttpRequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: "DELETE",
    });
  }
}

/**
 * Singleton instance of HttpClient
 */
export const httpClient = new HttpClient();
