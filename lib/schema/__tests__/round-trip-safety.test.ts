import { describe, it, expect } from 'vitest';
import { ProjectSchemaParser, SchemaDefinition } from '../project-schema-parser';
import { isConfigEditable } from '../round-trip-safety';

const schema: SchemaDefinition = {
  $defs: {
    RoleConfig: {
      type: 'object',
      properties: {
        aws: {
          type: 'object',
          properties: {
            account_id: { type: 'string' },
          },
        },
      },
    },
  },
  properties: {
    roles: {
      type: 'object',
      additionalProperties: { $ref: '#/$defs/RoleConfig' },
    },
  },
};

function editable(yaml: string): boolean {
  return isConfigEditable(new ProjectSchemaParser(schema), yaml);
}

describe('isConfigEditable', () => {
  it('returns true when the file round-trips losslessly', () => {
    const yaml = [
      'roles:',
      '  admin:',
      '    aws:',
      '      account_id: "123456"',
      '',
    ].join('\n');
    expect(editable(yaml)).toBe(true);
  });

  // JA-2927: standalone comments and irregular child indentation used to
  // trip the guard (read-only). The parser now preserves both, so these files
  // are editable again.
  it('returns true when a standalone comment is preserved (JA-2927)', () => {
    const yaml = [
      'roles:',
      '  # a section marker comment',
      '  admin:',
      '    aws:',
      '      account_id: "123456"',
      '',
    ].join('\n');
    expect(editable(yaml)).toBe(true);
  });

  it('returns true when a child block uses an irregular indent step (JA-2927)', () => {
    const yaml = [
      'roles:',
      '  admin:',
      '    aws:',
      '        account_id: "123456"',
      '',
    ].join('\n');
    expect(editable(yaml)).toBe(true);
  });

  it('still returns false for a genuinely lossy file (guard intact)', () => {
    // A map section whose keys are indented at an unexpected step (+4 from the
    // section header instead of +2) is not something the parser models, so the
    // entries are dropped on round-trip and the guard must keep it read-only.
    const yaml = [
      'roles:',
      '    admin:',
      '      aws:',
      '        account_id: "123456"',
      '',
    ].join('\n');
    expect(editable(yaml)).toBe(false);
  });
});
