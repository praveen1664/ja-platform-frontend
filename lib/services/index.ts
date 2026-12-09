export { AppService } from "./app-service";

export { ProjectService } from "./projects-service";
export type { ProjectsQueryParams } from "./projects-service";

export { SchemaService } from "./schema-service";
export type { JSONSchema } from "./schema-service";

export { SecretsService } from "./secrets-service";

export { MeService } from "./me-service";
export type { AdminTier, MeResponse } from "@/lib/types/me.types";

// Factory functions for authenticated services (recommended)
export {
  getSession,
  getHttpClient,
  getMeService,
  getAppService,
  getProjectService,
  getSchemaService,
  getSecretsService,
  AuthenticationError,
} from "./factory";
