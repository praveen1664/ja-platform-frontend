import { HttpClient, httpClient } from "@/lib/http";
import { serviceCall } from "./service-utils";
import type {
  ListSecretsProjectsResponse,
  ListSecretsResponse,
  ListFoldersResponse,
  GetSecretResponse,
  SecretMutationResponse,
  FolderMutationResponse,
  MessageResponse,
  SecretPathParams,
  GetSecretParams,
  SecretWriteBody,
  SecretRefBody,
} from "@/lib/types/secrets.types";

/**
 * The JAS API wraps every successful response in a `{ data: ... }` envelope
 * (see the backend `writeJSON` helper). The service unwraps it here so callers
 * get the inner payload directly. List arrays are defaulted to `[]` because the
 * backend marshals empty Go slices as JSON `null`.
 */
interface ApiEnvelope<T> {
  data: T;
}

export class SecretsService {
  private readonly endpoints = {
    SECRETS: "/api/v1/secrets",
    SECRETS_DETAIL: "/api/v1/secrets/detail",
    SECRETS_DELETE: "/api/v1/secrets/delete",
    SECRETS_FOLDERS: "/api/v1/secrets/folders",
    SECRETS_FOLDERS_DELETE: "/api/v1/secrets/folders/delete",
    SECRETS_PROJECTS: "/api/v1/secrets/projects",
  } as const;

  private client: HttpClient;

  constructor(client?: HttpClient) {
    this.client = client || httpClient;
  }

  async listProjects(): Promise<ListSecretsProjectsResponse> {
    return serviceCall("list secret projects", async () => {
      const res = await this.client.get<ApiEnvelope<ListSecretsProjectsResponse>>(
        this.endpoints.SECRETS_PROJECTS,
        { revalidate: 60 },
      );
      return {
        projects: res.data?.projects ?? [],
        total: res.data?.total ?? 0,
      };
    });
  }

  async listSecrets(p: SecretPathParams): Promise<ListSecretsResponse> {
    return serviceCall("list secrets", async () => {
      const res = await this.client.get<ApiEnvelope<ListSecretsResponse>>(this.endpoints.SECRETS, {
        params: this.pathParams(p),
        revalidate: 0,
      });
      return {
        secrets: res.data?.secrets ?? [],
        folders: res.data?.folders ?? [],
        total: res.data?.total ?? 0,
      };
    });
  }

  async listFolders(p: SecretPathParams): Promise<ListFoldersResponse> {
    return serviceCall("list folders", async () => {
      const res = await this.client.get<ApiEnvelope<ListFoldersResponse>>(
        this.endpoints.SECRETS_FOLDERS,
        { params: this.pathParams(p), revalidate: 0 },
      );
      return {
        folders: res.data?.folders ?? [],
        total: res.data?.total ?? 0,
      };
    });
  }

  async getSecret(p: GetSecretParams): Promise<GetSecretResponse> {
    const params: Record<string, string> = {
      project_id: p.project_id,
      environment: p.environment,
      secret_path: p.secret_path,
      name: p.name,
    };
    if (p.expand_references) params.expand_references = "true";
    return serviceCall("get secret", async () => {
      const res = await this.client.get<ApiEnvelope<GetSecretResponse>>(
        this.endpoints.SECRETS_DETAIL,
        { params, revalidate: 0 },
      );
      return res.data;
    });
  }

  async createSecret(body: SecretWriteBody): Promise<SecretMutationResponse> {
    return serviceCall("create secret", async () => {
      const res = await this.client.post<ApiEnvelope<SecretMutationResponse>>(
        this.endpoints.SECRETS,
        body,
      );
      return res.data;
    });
  }

  async updateSecret(body: SecretWriteBody): Promise<SecretMutationResponse> {
    return serviceCall("update secret", async () => {
      const res = await this.client.put<ApiEnvelope<SecretMutationResponse>>(
        this.endpoints.SECRETS,
        body,
      );
      return res.data;
    });
  }

  async deleteSecret(body: SecretRefBody): Promise<MessageResponse> {
    return serviceCall("delete secret", async () => {
      const res = await this.client.post<ApiEnvelope<MessageResponse>>(
        this.endpoints.SECRETS_DELETE,
        body,
      );
      return res.data;
    });
  }

  async createFolder(body: SecretRefBody): Promise<FolderMutationResponse> {
    return serviceCall("create folder", async () => {
      const res = await this.client.post<ApiEnvelope<FolderMutationResponse>>(
        this.endpoints.SECRETS_FOLDERS,
        body,
      );
      return res.data;
    });
  }

  async deleteFolder(body: SecretRefBody): Promise<MessageResponse> {
    return serviceCall("delete folder", async () => {
      const res = await this.client.post<ApiEnvelope<MessageResponse>>(
        this.endpoints.SECRETS_FOLDERS_DELETE,
        body,
      );
      return res.data;
    });
  }

  private pathParams(p: SecretPathParams): Record<string, string> {
    const params: Record<string, string> = {
      project_id: p.project_id,
      environment: p.environment,
    };
    if (p.secret_path) params.secret_path = p.secret_path;
    return params;
  }
}
