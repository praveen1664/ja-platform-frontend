# Schema-Driven Frontend Architecture

This directory contains the schema-related logic for the Ja Platform frontend. The frontend uses a **schema-driven architecture** where the JSON schema is fetched from the API at runtime.

## Architecture Overview

```
Project Repository (.schemas/project.schema.json)
    ↓
Backend API (serves schema, with local fallback for dev)
    ↓
GET /api/v1/infra/schemas/project
    ↓
Frontend fetches at runtime
    ↓
Schema-Driven UI (dynamic form generation)
```

## Key Principle: API is the Source of Truth

The schema lives in the **project repository** (`.schemas/project.schema.json`). The **backend API** serves it to the frontend. This ensures:

- Schema changes propagate automatically
- Frontend always uses the latest schema
- No schema files in the frontend repo

## Key Files

### `project-schema-parser.ts`

Parses the schema structure for UI generation. Key methods:

```typescript
const parser = new ProjectSchemaParser(schema);

// Get all top-level sections (e.g., ['roles', 'infisical', 'artifactory'])
parser.getTopLevelSections();

// Get display title from x-ui-title, title, or formatted name
parser.getSectionTitle('infisical');  // "Infisical Secrets Management"

// Get color from x-ui-color or deterministic palette
parser.getSectionColor('infisical');  // "green"

// Get resolved schema for a section
parser.getSectionSchema('roles');
```

### `schema-driven-ui.tsx`

Generates form components dynamically from the schema.

## Workflow

### Server Component (recommended)

Fetch schema in server component and pass to client:

```typescript
// In page.tsx (server component)
const schemaService = await getSchemaService();
const schema = await schemaService.getProjectSchema();

return <EditorComponent schema={schema} />;
```

### Client Component

For client components that need the schema, pass it from a server component as a prop or use the schema service.

## Schema Utilities

Type-safe utility functions in `lib/schema/schema-utils.ts` provide **fully schema-driven** runtime access to project properties. These functions discover structure from the schema - no hardcoded section names:

```typescript
import {
  getPresentSections,
  getAggregateStats,
  getAllPresentSections,
  projectHasSection,
  getSectionColorClasses,
} from "@/lib/schema/schema-utils";

// Get all present sections for a project (schema-driven)
const sections = getPresentSections(project, schema);
// Returns: [{ sectionName: "roles", title: "Roles", color: "cyan", isMapSection: true, itemCount: 5 }, ...]

// Aggregate stats across all projects
const stats = getAggregateStats(projects, schema);
// Returns stats for each schema section: projectCount, totalItemCount (for maps)

// Get all sections that have data across projects (for filters)
const allSections = getAllPresentSections(projectsByGroup, schema);

// Check if a project has a specific section
if (projectHasSection(project, "infisical")) { ... }

// Get Tailwind color classes for a section
const colors = getSectionColorClasses(section.color);
```

The components use these utilities to dynamically render badges, stats, and filters based on whatever sections the schema defines.

## Schema Development

The schema is maintained in the **backend repository** at `schemas/project.schema.json` for local development. See the backend's `schemas/README.md` for development guidelines.

To develop with schema changes:

1. Edit the schema in the backend repo (`ja-platform-api/schemas/project.schema.json`)
2. Run the backend (`make run`) - it automatically loads the local schema
3. The frontend will fetch the updated schema from the API
4. When ready, push the schema to the project repository at `.schemas/project.schema.json`

## UI Extension Properties

The schema parser recognizes custom extension properties for UI rendering:

| Extension | Description | Fallback |
|-----------|-------------|----------|
| `x-ui-title` | Human-readable section title | Schema `title` or formatted section name |
| `x-ui-color` | Color theme for the section | Deterministic color from palette |

These are set in the schema (see backend `schemas/README.md`) and read by `ProjectSchemaParser`.

## Benefits

1. **Single Source of Truth**: Schema in project repository
2. **Automatic Updates**: Schema changes propagate via API
3. **Dynamic UI**: Forms generated from schema structure
4. **Schema-Driven Display**: Titles and colors defined in schema, not hardcoded

## Common Patterns

### Accessing Schema Properties

Use the schema utility functions for type-safe property access:

```typescript
import { getProjectRoles, getTotalRolesCount } from "@/lib/schema/schema-utils";

// Preferred: use utility functions
const roleCount = getTotalRolesCount(project);
const roles = getProjectRoles(project);

// The utilities handle undefined/null checks internally
```

### Field Naming

Use exact names from schema:

- `role.googleworkspace` (as in schema)
- `role.google_workspace` (wrong)

## Development Commands

```bash
# Type check entire frontend
pnpm tsc --noEmit

# Build
pnpm build
```
