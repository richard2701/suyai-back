import type { Core } from '@strapi/strapi';

/**
 * Home fields superseded by the redesign (suyai-back#25). They stay in the schema and keep
 * resolving until the frontend stops querying them; removal is tracked as a follow-up.
 * Each entry is re-declared with its exact shadow-CRUD output type so the SDL merge only adds
 * the `@deprecated` directive and never changes the field type.
 */
export const HOME_DEPRECATED_FIELDS = [
  {
    field: 'cards',
    type: 'ComponentCommonsGridCards',
    reason:
      'No one-to-one replacement: `destinations` does not provide `title`, `subtitle` or `articles`. A replacement must be defined before removal (suyai-back#141).',
  },
  {
    field: 'contactForm',
    type: 'ComponentCommonsFormSection',
    reason:
      'No one-to-one replacement: the `footer` single type has contact links but no `title` or `image` (suyai-back#141).',
  },
  {
    field: 'footer',
    type: 'ComponentUtilsFooter',
    reason:
      'Use the `footer` single type query instead: `Home.footer.copyright` is `Footer.copy` (suyai-back#25).',
  },
] as const;

export const buildHomeDeprecationTypeDefs = (): string => {
  const fields = HOME_DEPRECATED_FIELDS.map(
    ({ field, type, reason }) => `  ${field}: ${type} @deprecated(reason: ${JSON.stringify(reason)})`,
  ).join('\n');
  return `type Home {\n${fields}\n}\n`;
};

export default {
  register({ strapi }: { strapi: Core.Strapi }): void {
    strapi
      .plugin('graphql')
      .service('extension')
      .use(() => ({ typeDefs: buildHomeDeprecationTypeDefs() }));
  },
};
