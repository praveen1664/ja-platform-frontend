import { HttpClient } from "@/lib/http";

/**
 * JSON Schema response from the API
 */
export type JSONSchema = Record<string, unknown>;

/**
 * Service for fetching JSON schemas from the API
 */
export class SchemaService {
  private client: HttpClient;
  private schemaCache: Map<string, JSONSchema> = new Map();

  constructor(client: HttpClient) {
    this.client = client;
  }

  /**
   * Get a JSON schema by name
   * @param name - Schema name (e.g., "project")
   * @returns The JSON schema
   */
  async getSchema(name: string): Promise<JSONSchema> {
    // Check cache first
    const cached = this.schemaCache.get(name);
    if (cached) {
      return cached;
    }

    // Fetch from API
    const schema = await this.client.get<JSONSchema>(
      `/api/v1/infra/schemas/${name}`
    );

    // Cache the result
    this.schemaCache.set(name, schema);

    return schema;
  }

  /**
   * Get the project schema
   * Convenience method for the most common schema
   */
  async getProjectSchema(): Promise<JSONSchema> {
    return this.getSchema("project");
  }

  /**
   * Get the values.schema.json for a Helm chart from a Helm repository.
   * @param repoUrl - Helm repository URL (e.g., "https://justadvancetechnology.github.io/helm-charts")
   * @param chartName - Chart name (e.g., "generic-app")
   * @param version - Optional chart version (e.g., "2.0.0"). If omitted, uses latest.
   * @returns The JSON schema, or null if not available
   */
  async getHelmChartSchema(
    repoUrl: string,
    chartName: string,
    version?: string
  ): Promise<JSONSchema | null> {
    const cacheKey = `helm:${repoUrl}/${chartName}@${version || "latest"}`;
    const cached = this.schemaCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const params = new URLSearchParams({ repo: repoUrl, chart: chartName });
    if (version) params.set("version", version);

    try {
      const schema = await this.client.get<JSONSchema>(
        `/api/v1/helm/chart-schema?${params}`
      );
      this.schemaCache.set(cacheKey, schema);
      return schema;
    } catch {
      return null;
    }
  }

  /**
   * Clear the schema cache
   * Useful for forcing a refresh
   */
  clearCache(): void {
    this.schemaCache.clear();
  }
}
