import { describe, it, expect } from 'vitest';
import { ProjectSchemaParser, SchemaDefinition } from '../project-schema-parser';
import { SchemaAwareYAMLParser } from '../schema-aware-yaml-parser';
import { SchemaAwareYAMLSerializer } from '../schema-aware-yaml-serializer';

/**
 * Minimal schema that models a typical project YAML with:
 * - An object section (infisical) with scalar fields
 * - A map section (roles) with dynamic keys containing nested objects
 */
const testSchema: SchemaDefinition = {
  $defs: {
    InfisicalConfig: {
      type: 'object',
      title: 'Infisical',
      properties: {
        project_id: { type: 'string', description: 'Project ID' },
        environment: { type: 'string', description: 'Environment' },
        secret_path: { type: 'string', description: 'Secret path' },
        enabled: { type: 'boolean', description: 'Enabled' },
      },
    },
    RoleConfig: {
      type: 'object',
      title: 'Role',
      properties: {
        aws: {
          type: 'object',
          properties: {
            account_id: { type: 'string' },
            role_name: { type: 'string' },
          },
        },
        gcp: {
          type: 'object',
          properties: {
            project: { type: 'string' },
            service_account: { type: 'string' },
          },
        },
        permissions: {
          type: 'array',
          items: { type: 'string' },
        },
      },
    },
    // Mirrors the real litellm def: an object section containing a nested
    // additionalProperties map (service_accounts) whose entries mix scalars
    // and a nested object. This is the shape that triggers JA-2926.
    LiteLLMServiceAccount: {
      type: 'object',
      properties: {
        service_account_id: { type: 'string' },
        metadata: {
          type: 'object',
          properties: {
            project_code: { type: 'string' },
          },
        },
        infisical_env_slug: { type: 'string' },
      },
    },
    LiteLLM: {
      type: 'object',
      title: 'LiteLLM',
      properties: {
        max_budget: { type: 'number' },
        service_accounts: {
          type: 'object',
          additionalProperties: {
            $ref: '#/$defs/LiteLLMServiceAccount',
          },
        },
      },
    },
  },
  properties: {
    infisical: {
      $ref: '#/$defs/InfisicalConfig',
    },
    roles: {
      type: 'object',
      additionalProperties: {
        $ref: '#/$defs/RoleConfig',
      },
    },
    litellm: {
      $ref: '#/$defs/LiteLLM',
    },
  },
};

function roundTrip(yaml: string, sectionName: string): string {
  const schemaParser = new ProjectSchemaParser(testSchema);
  const parser = new SchemaAwareYAMLParser(schemaParser, yaml);
  const parsed = parser.parseSection(sectionName);
  const serializer = new SchemaAwareYAMLSerializer(schemaParser, yaml);
  return serializer.serializeSection(sectionName, parsed);
}

describe('Schema-aware YAML round-trip', () => {
  it('object section: parse → serialize produces identical output', () => {
    const yaml = [
      'infisical:',
      '  project_id: abc123',
      '  environment: production',
      '  secret_path: /secrets',
      '  enabled: true',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'infisical')).toBe(yaml);
  });

  it('preserves key order when file order differs from schema order', () => {
    // Schema defines: project_id, environment, secret_path, enabled
    // File has them in reverse order
    const yaml = [
      'infisical:',
      '  enabled: true',
      '  secret_path: /secrets',
      '  environment: production',
      '  project_id: abc123',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'infisical')).toBe(yaml);
  });

  it('preserves blank lines between fields in object sections', () => {
    const yaml = [
      'infisical:',
      '  project_id: abc123',
      '',
      '  environment: production',
      '',
      '  secret_path: /secrets',
      '  enabled: true',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'infisical')).toBe(yaml);
  });

  it('preserves multiple consecutive blank lines', () => {
    const yaml = [
      'infisical:',
      '  project_id: abc123',
      '',
      '',
      '  environment: production',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'infisical')).toBe(yaml);
  });

  it('map section: parse → serialize produces identical output', () => {
    const yaml = [
      'roles:',
      '  admin:',
      '    aws:',
      '      account_id: "123456"',
      '      role_name: admin-role',
      '  reader:',
      '    aws:',
      '      account_id: "789012"',
      '      role_name: reader-role',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'roles')).toBe(yaml);
  });

  it('preserves blank lines between map keys', () => {
    const yaml = [
      'roles:',
      '  admin:',
      '    aws:',
      '      account_id: "123456"',
      '      role_name: admin-role',
      '',
      '  reader:',
      '    aws:',
      '      account_id: "789012"',
      '      role_name: reader-role',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'roles')).toBe(yaml);
  });

  it('modified field only changes that field in output', () => {
    const yaml = [
      'infisical:',
      '  project_id: abc123',
      '  environment: production',
      '  secret_path: /secrets',
      '',
    ].join('\n');

    const schemaParser = new ProjectSchemaParser(testSchema);
    const parser = new SchemaAwareYAMLParser(schemaParser, yaml);
    const parsed = parser.parseSection('infisical');

    // Modify only environment
    parsed.environment = {
      _meta: {
        ...parsed.environment._meta,
        modified: true,
      },
      value: 'staging',
    };

    const serializer = new SchemaAwareYAMLSerializer(schemaParser, yaml);
    const result = serializer.serializeSection('infisical', parsed);

    // project_id and secret_path should be unchanged (original lines)
    expect(result).toContain('  project_id: abc123');
    expect(result).toContain('  secret_path: /secrets');
    // environment should be updated
    expect(result).toContain('  environment: staging');
    // Key order should be preserved
    const lines = result.split('\n');
    const pidIdx = lines.findIndex(l => l.includes('project_id'));
    const envIdx = lines.findIndex(l => l.includes('environment'));
    const spIdx = lines.findIndex(l => l.includes('secret_path'));
    expect(pidIdx).toBeLessThan(envIdx);
    expect(envIdx).toBeLessThan(spIdx);
  });

  it('preserves array fields in round-trip', () => {
    const yaml = [
      'roles:',
      '  admin:',
      '    permissions:',
      '      - read',
      '      - write',
      '      - admin',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'roles')).toBe(yaml);
  });

  it('preserves trailing blank lines between sections', () => {
    // Multi-section file: infisical followed by roles with blank line separating them
    const yaml = [
      'infisical:',
      '  project_id: abc123',
      '  environment: production',
      '',
      'roles:',
      '  admin:',
      '    aws:',
      '      account_id: "123456"',
      '      role_name: admin-role',
      '',
    ].join('\n');

    // Round-trip infisical section should preserve the blank line before roles
    const result = roundTrip(yaml, 'infisical');
    expect(result).toBe(yaml);
  });

  it('full multi-section round-trip preserves all formatting', () => {
    const yaml = [
      'infisical:',
      '  project_id: abc123',
      '  environment: production',
      '',
      'roles:',
      '  admin:',
      '    aws:',
      '      account_id: "123456"',
      '      role_name: admin-role',
      '',
      '  reader:',
      '    aws:',
      '      account_id: "789012"',
      '      role_name: reader-role',
      '',
    ].join('\n');

    // Simulate the coordinator: serialize each section sequentially
    const schemaParser = new ProjectSchemaParser(testSchema);
    let result = yaml;

    for (const sectionName of ['infisical', 'roles']) {
      const parser = new SchemaAwareYAMLParser(schemaParser, result);
      const parsed = parser.parseSection(sectionName);
      if (parsed !== null && parsed !== undefined) {
        const serializer = new SchemaAwareYAMLSerializer(schemaParser, result);
        result = serializer.serializeSection(sectionName, parsed);
      }
    }

    expect(result).toBe(yaml);
  });

  // --- JA-2926: nested additionalProperties maps + unmodeled fields ---

  it('object section with a nested additionalProperties map round-trips (litellm.service_accounts)', () => {
    const yaml = [
      'litellm:',
      '  max_budget: 1500',
      '  service_accounts:',
      '    ja-shared-dev:',
      '      service_account_id: ja-shared-dev',
      '      metadata:',
      '        project_code: JAT-PLT-01',
      '      infisical_env_slug: dev',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'litellm')).toBe(yaml);
  });

  it('nested map with multiple entries round-trips', () => {
    const yaml = [
      'litellm:',
      '  service_accounts:',
      '    acct-a:',
      '      service_account_id: acct-a',
      '      infisical_env_slug: dev',
      '    acct-b:',
      '      service_account_id: acct-b',
      '      metadata:',
      '        project_code: JAT-PLT-02',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'litellm')).toBe(yaml);
  });

  it('preserves fields absent from the schema (unmodeled field in a role entry)', () => {
    // RoleConfig has no `infisical` property; its nested `role` scalar must
    // still survive the round-trip rather than being dropped.
    const yaml = [
      'roles:',
      '  role_ja_admin:',
      '    aws:',
      '      account_id: "123456"',
      '      role_name: admin-role',
      '    infisical:',
      '      role: devops',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'roles')).toBe(yaml);
  });

  // --- JA-2927: standalone comments + irregular indentation ---

  it('preserves a standalone comment above a map key (juliet pattern)', () => {
    // `# SMPC`-style comments sit at key indent between role keys and must
    // survive in place rather than being dropped.
    const yaml = [
      'roles:',
      '  # admin group',
      '  admin:',
      '    aws:',
      '      account_id: "123456"',
      '      role_name: admin-role',
      '  # reader group',
      '  reader:',
      '    aws:',
      '      account_id: "789012"',
      '      role_name: reader-role',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'roles')).toBe(yaml);
  });

  it('preserves commented-out lines indented under an inline {} map key (bravo pattern)', () => {
    const yaml = [
      'roles:',
      '  role_devops: {}',
      '    # TODO: uncomment after the group is created',
      '    # aws:',
      '    #   account_id: "000000"',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'roles')).toBe(yaml);
  });

  it('preserves a child block indented at an irregular step (advancetechie2_surge pattern)', () => {
    // `aws:` is at indent 4; its children are at indent 8 (skipping the
    // expected 6). `aws` is the role's last field, so nothing after it
    // extends the captured span — the block must survive on its own.
    const yaml = [
      'roles:',
      '  admin:',
      '    aws:',
      '        account_id: "123456"',
      '        role_name: admin-role',
      '  reader:',
      '    gcp:',
      '      project: p1',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'roles')).toBe(yaml);
  });

  it('preserves a standalone comment above a field in an object section', () => {
    const yaml = [
      'infisical:',
      '  project_id: abc123',
      '  # production settings',
      '  environment: production',
      '  secret_path: /secrets',
      '',
    ].join('\n');

    expect(roundTrip(yaml, 'infisical')).toBe(yaml);
  });
});
