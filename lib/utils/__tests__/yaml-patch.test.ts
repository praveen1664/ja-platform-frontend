import { describe, it, expect } from 'vitest';
import { resolveSchemaRefs, patchYamlValue, formatYamlScalar } from '../yaml-patch';

describe('resolveSchemaRefs', () => {
  it('resolves $ref to $defs', () => {
    const schema = {
      $defs: {
        Server: { type: 'object', properties: { port: { type: 'integer' } } },
      },
      properties: {
        server: { $ref: '#/$defs/Server' },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.server).toEqual({
      type: 'object',
      properties: { port: { type: 'integer' } },
    });
  });

  it('resolves $ref to definitions (legacy format)', () => {
    const schema = {
      definitions: {
        Item: { type: 'string', description: 'An item' },
      },
      properties: {
        name: { $ref: '#/definitions/Item' },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.name).toEqual({
      type: 'string',
      description: 'An item',
    });
  });

  it('resolves nested $ref', () => {
    const schema = {
      $defs: {
        Inner: { type: 'boolean' },
        Outer: { type: 'object', properties: { flag: { $ref: '#/$defs/Inner' } } },
      },
      properties: {
        config: { $ref: '#/$defs/Outer' },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.config.properties.flag).toEqual({ type: 'boolean' });
  });

  it('handles circular references without infinite loop', () => {
    const schema = {
      $defs: {
        Node: {
          type: 'object',
          properties: {
            child: { $ref: '#/$defs/Node' },
          },
        },
      },
      properties: {
        root: { $ref: '#/$defs/Node' },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.root.type).toBe('object');
    // The circular child should be a fallback
    expect(resolved.properties.root.properties.child.description).toContain('circular ref');
  });

  it('merges sibling properties with $ref', () => {
    const schema = {
      $defs: {
        Base: { type: 'object', properties: { name: { type: 'string' } } },
      },
      properties: {
        item: { $ref: '#/$defs/Base', description: 'Custom description' },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.item.description).toBe('Custom description');
    expect(resolved.properties.item.properties.name).toEqual({ type: 'string' });
  });

  it('strips $defs from output', () => {
    const schema = {
      $defs: { Foo: { type: 'string' } },
      properties: { foo: { $ref: '#/$defs/Foo' } },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.$defs).toBeUndefined();
    expect(resolved.definitions).toBeUndefined();
  });

  it('preserves non-$ref properties as-is', () => {
    const schema = {
      properties: {
        enabled: { type: 'boolean', description: 'Toggle feature' },
        count: { type: 'integer', minimum: 0 },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.enabled).toEqual({ type: 'boolean', description: 'Toggle feature' });
    expect(resolved.properties.count).toEqual({ type: 'integer', minimum: 0 });
  });

  it('returns unresolvable $ref as-is', () => {
    const schema = {
      properties: {
        ext: { $ref: '#/$defs/DoesNotExist' },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.ext.$ref).toBe('#/$defs/DoesNotExist');
  });

  it('handles null/undefined input', () => {
    expect(resolveSchemaRefs(null)).toBeNull();
    expect(resolveSchemaRefs(undefined)).toBeUndefined();
  });

  it('resolves arrays of $ref', () => {
    const schema = {
      $defs: {
        Str: { type: 'string' },
        Num: { type: 'number' },
      },
      properties: {
        value: { oneOf: [{ $ref: '#/$defs/Str' }, { $ref: '#/$defs/Num' }] },
      },
    };
    const resolved = resolveSchemaRefs(schema);
    expect(resolved.properties.value.oneOf).toEqual([
      { type: 'string' },
      { type: 'number' },
    ]);
  });
});

describe('formatYamlScalar', () => {
  it('formats booleans', () => {
    expect(formatYamlScalar(true)).toBe('true');
    expect(formatYamlScalar(false)).toBe('false');
  });

  it('formats numbers', () => {
    expect(formatYamlScalar(42)).toBe('42');
    expect(formatYamlScalar(3.14)).toBe('3.14');
    expect(formatYamlScalar(0)).toBe('0');
  });

  it('formats null/undefined', () => {
    expect(formatYamlScalar(null)).toBe('null');
    expect(formatYamlScalar(undefined)).toBe('null');
  });

  it('formats plain strings', () => {
    expect(formatYamlScalar('hello')).toBe('hello');
    expect(formatYamlScalar('my-app')).toBe('my-app');
  });

  it('quotes strings with special characters', () => {
    expect(formatYamlScalar('key: value')).toBe('"key: value"');
    expect(formatYamlScalar('a # b')).toBe('"a # b"');
    expect(formatYamlScalar('')).toBe('""');
  });
});

describe('patchYamlValue', () => {
  it('patches a top-level scalar value', () => {
    const yaml = `enabled: false\nname: test`;
    const result = patchYamlValue(yaml, ['enabled'], true);
    expect(result).toBe(`enabled: true\nname: test`);
  });

  it('preserves comments when patching', () => {
    const yaml = `# Main config\nenabled: false # toggle this\nname: test`;
    const result = patchYamlValue(yaml, ['enabled'], true);
    expect(result).toBe(`# Main config\nenabled: true # toggle this\nname: test`);
  });

  it('patches a nested value', () => {
    const yaml = `server:\n  port: 8080\n  host: localhost`;
    const result = patchYamlValue(yaml, ['server', 'port'], 3000);
    expect(result).toBe(`server:\n  port: 3000\n  host: localhost`);
  });

  it('preserves unrelated lines and comments', () => {
    const yaml = [
      '# Database config',
      'database:',
      '  host: db.example.com',
      '  port: 5432 # default postgres port',
      '',
      '# App config',
      'app:',
      '  debug: false',
    ].join('\n');
    const result = patchYamlValue(yaml, ['database', 'port'], 3306);
    expect(result).toContain('# Database config');
    expect(result).toContain('  port: 3306 # default postgres port');
    expect(result).toContain('  host: db.example.com');
    expect(result).toContain('# App config');
    expect(result).toContain('  debug: false');
  });

  it('appends missing top-level key', () => {
    const yaml = `existing: true`;
    const result = patchYamlValue(yaml, ['newKey'], 'newValue');
    expect(result).toContain('existing: true');
    expect(result).toContain('newKey: newValue');
  });

  it('appends missing nested key under existing parent', () => {
    const yaml = `server:\n  port: 8080`;
    const result = patchYamlValue(yaml, ['server', 'host'], 'localhost');
    expect(result).toContain('server:');
    expect(result).toContain('  port: 8080');
    expect(result).toContain('  host: localhost');
  });

  it('creates missing parent and child key', () => {
    const yaml = `existing: true`;
    const result = patchYamlValue(yaml, ['newParent', 'child'], 'value');
    expect(result).toContain('existing: true');
    expect(result).toContain('newParent:');
    expect(result).toContain('  child: value');
  });

  it('handles deeply nested paths', () => {
    const yaml = [
      'a:',
      '  b:',
      '    c: old',
    ].join('\n');
    const result = patchYamlValue(yaml, ['a', 'b', 'c'], 'new');
    expect(result).toBe([
      'a:',
      '  b:',
      '    c: new',
    ].join('\n'));
  });

  it('does not modify other keys at the same level', () => {
    const yaml = [
      'alpha: 1',
      'beta: 2',
      'gamma: 3',
    ].join('\n');
    const result = patchYamlValue(yaml, ['beta'], 99);
    expect(result).toBe([
      'alpha: 1',
      'beta: 99',
      'gamma: 3',
    ].join('\n'));
  });

  it('handles boolean toggle in real-world YAML', () => {
    const yaml = [
      '# Turn off telemetry',
      'telemetry:',
      '  enabled: false',
      '',
      'generatePostgresqlPasswordSecret: false',
    ].join('\n');
    const result = patchYamlValue(yaml, ['telemetry', 'enabled'], true);
    expect(result).toBe([
      '# Turn off telemetry',
      'telemetry:',
      '  enabled: true',
      '',
      'generatePostgresqlPasswordSecret: false',
    ].join('\n'));
  });

  it('does not confuse nested keys with top-level keys of the same name', () => {
    const yaml = [
      'parent:',
      '  name: child-name',
      'name: top-name',
    ].join('\n');
    const result = patchYamlValue(yaml, ['name'], 'updated');
    expect(result).toBe([
      'parent:',
      '  name: child-name',
      'name: updated',
    ].join('\n'));
  });
});
