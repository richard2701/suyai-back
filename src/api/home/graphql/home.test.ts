import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { parse, Kind, type GraphQLObjectType, type ObjectTypeDefinitionNode } from 'graphql';
import homeSchema from '../content-types/home/schema.json';
import homeGraphql, { HOME_DEPRECATED_FIELDS, buildHomeDeprecationTypeDefs } from './home';
import app from '../../../index';

// Mirrors plugin-graphql's component type naming: `commons.grid-cards` -> `ComponentCommonsGridCards`.
const componentTypeName = (componentUid: string): string =>
  `Component${componentUid
    .split(/[.-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')}`;

// `mergeSchemas` is what @strapi/plugin-graphql applies to extension typeDefs. Both packages are
// loaded as CommonJS so the test uses a single `graphql` instance.
const requireCjs = createRequire(__filename);
const { buildSchema } = requireCjs('graphql') as typeof import('graphql');
const { mergeSchemas } = requireCjs('@graphql-tools/schema') as typeof import('@graphql-tools/schema');

const attributes = homeSchema.attributes as Record<
  string,
  { type: string; component?: string; repeatable?: boolean; required?: boolean }
>;

describe('home GraphQL deprecations', () => {
  it('builds valid SDL that only deprecates the listed Home fields', () => {
    const doc = parse(buildHomeDeprecationTypeDefs());
    const [definition] = doc.definitions as ObjectTypeDefinitionNode[];

    expect(doc.definitions).toHaveLength(1);
    expect(definition.kind).toBe(Kind.OBJECT_TYPE_DEFINITION);
    expect(definition.name.value).toBe('Home');
    expect(definition.fields?.map((field) => field.name.value)).toEqual(
      HOME_DEPRECATED_FIELDS.map(({ field }) => field),
    );
    for (const field of definition.fields ?? []) {
      expect(field.directives?.map((directive) => directive.name.value)).toEqual(['deprecated']);
    }
  });

  it.each(HOME_DEPRECATED_FIELDS)(
    'keeps `$field` in the content-type with the same GraphQL type',
    ({ field, type }) => {
      const attribute = attributes[field];

      expect(attribute?.type).toBe('component');
      // A repeatable or required component would be a list or non-null type in GraphQL.
      expect(attribute?.repeatable ?? false).toBe(false);
      expect(attribute?.required ?? false).toBe(false);
      expect(componentTypeName(attribute?.component ?? '')).toBe(type);
    },
  );

  it('only adds the deprecation reason when merged into an existing schema', () => {
    const componentTypes = HOME_DEPRECATED_FIELDS.map(({ type }) => `type ${type} { id: ID! }`).join(' ');
    const homeFields = HOME_DEPRECATED_FIELDS.map(({ field, type }) => `${field}: ${type}`).join(' ');
    const base = buildSchema(`
      ${componentTypes}
      type Home { title: String ${homeFields} }
      type Query { home: Home }
    `);

    const merged = mergeSchemas({ schemas: [base], typeDefs: [buildHomeDeprecationTypeDefs()] });
    const fields = (merged.getType('Home') as GraphQLObjectType).getFields();

    expect(Object.keys(fields).sort()).toEqual(
      ['title', ...HOME_DEPRECATED_FIELDS.map(({ field }) => field)].sort(),
    );
    expect(fields.title.deprecationReason).toBeUndefined();
    for (const { field, type, reason } of HOME_DEPRECATED_FIELDS) {
      expect(String(fields[field].type)).toBe(type);
      expect(fields[field].deprecationReason).toBe(reason);
    }
  });

  it('hands the typeDefs to the GraphQL extension service', () => {
    const use = vi.fn();
    const strapi = { plugin: () => ({ service: () => ({ use }) }) };

    homeGraphql.register({ strapi } as unknown as Parameters<typeof homeGraphql.register>[0]);

    expect(use).toHaveBeenCalledTimes(1);
    expect(use.mock.calls[0][0]()).toEqual({ typeDefs: buildHomeDeprecationTypeDefs() });
  });

  it('is registered by the application', () => {
    const register = vi.spyOn(homeGraphql, 'register').mockImplementation(() => undefined);
    const noop = () => undefined;
    const shadowCRUD = () => ({
      disable: noop,
      disableActions: noop,
      field: () => ({ disableInput: noop, disableFilters: noop }),
    });
    const strapi = {
      server: { app: {} },
      documents: { use: noop },
      requestContext: {},
      contentTypes: {},
      plugin: () => ({ service: () => ({ use: noop, shadowCRUD }) }),
    };

    app.register({ strapi } as unknown as Parameters<typeof app.register>[0]);

    expect(register).toHaveBeenCalledWith({ strapi });
    register.mockRestore();
  });

  it('keeps the replacement relations wired on Home', () => {
    expect(attributes.destinations).toMatchObject({ type: 'relation' });
    expect(attributes.testimonials).toMatchObject({ type: 'relation' });
  });
});
