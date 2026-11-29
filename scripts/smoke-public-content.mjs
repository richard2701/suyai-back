// Public content smoke test (suyai-back#97). Read-only: sends anonymous GraphQL queries and
// non-mutating REST probes, never writes.
//
//   node scripts/smoke-public-content.mjs                 # https://api.transfersuyai.cl
//   API_URL=http://localhost:1337 node scripts/smoke-public-content.mjs
//
// Exit code 1 when any type the frontend (villa-tour src/api/Queries.ts) reads is Forbidden,
// null or unreachable, or when an anonymous write probe is not answered with 403.

const API = (process.env.API_URL ?? 'https://api.transfersuyai.cl').replace(/\/+$/, '');
// Generous enough for a cold start of the API.
const TIMEOUT_MS = 30_000;

// One check per type queried by villa-tour. `required: false` marks content that is
// allowed to be empty (the frontend hides the section), so it only warns.
const CHECKS = [
  { name: 'home', query: '{ home { documentId hero { title } } }', required: true },
  { name: 'transfer', query: '{ transfer { documentId hero { title } } }', required: true },
  { name: 'tour', query: '{ tour { documentId hero { title } cards { title } seo { metaTitle } } }', required: true },
  { name: 'global', query: '{ global { siteName siteDescription season } }', required: true },
  { name: 'navbar', query: '{ navbar { documentId links { url } } }', required: true },
  { name: 'footer', query: '{ footer { documentId copy officeLocation } }', required: true },
  { name: 'term', query: '{ term { documentId title } }', required: true },
  { name: 'privacy', query: '{ privacy { documentId title } }', required: true },
  { name: 'articles', query: '{ articles(pagination: { limit: 1 }) { documentId category { slug } } }', required: true },
  { name: 'categories', query: '{ categories(pagination: { limit: 1 }) { documentId } }', required: true },
  { name: 'destinations', query: '{ destinations(pagination: { limit: 1 }) { documentId tours { documentId } } }', required: true },
  { name: 'magicBanner', query: '{ magicBanner { documentId title } }', required: false },
  { name: 'testimonials', query: '{ testimonials(pagination: { limit: 1 }) { documentId } }', required: false },
  { name: 'tableInformations', query: '{ tableInformations(pagination: { limit: 1 }) { documentId } }', required: false },
];

// Anonymous writes must be rejected. An empty body is used on purpose: when the action is
// allowed Strapi answers 400 "Missing data payload" without writing; when it is denied, 403.
// Only 403 passes: every path below exists, so 404/405 means a wrong API_URL or a renamed route.
const WRITE_PROBES = [
  ['PUT', '/api/home'],
  ['PUT', '/api/tour'],
  ['PUT', '/api/transfer'],
  ['PUT', '/api/global'],
  ['PUT', '/api/navbar'],
  ['PUT', '/api/footer'],
  ['PUT', '/api/term'],
  ['PUT', '/api/privacy'],
  ['PUT', '/api/magic-banner'],
  ['POST', '/api/categories'],
  ['POST', '/api/destinations'],
  ['POST', '/api/testimonials'],
  ['POST', '/api/articles'],
  ['POST', '/api/table-informations'],
];

const isEmpty = (v) => v == null || (Array.isArray(v) && v.length === 0);

let failures = 0;
let warnings = 0;

const fail = (message) => {
  failures += 1;
  console.log(`FAIL  ${message}`);
};

// Never throws: network errors and timeouts are returned as `error`.
const request = async (method, path, body) => {
  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { res, text: await res.text() };
  } catch (error) {
    return { error: error.cause?.message || error.cause?.code || error.message };
  }
};

const parseJson = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

// Runs one GraphQL query and returns the value of the `name` root field when it passes.
const check = async ({ name, query, variables, required }) => {
  const { res, text, error } = await request('POST', '/graphql', { query, variables });
  if (error) return fail(`${name}: request failed (${error})`);

  const json = parseJson(text);
  const errors = json?.errors?.map((e) => e.message).join('; ');
  if (errors) return fail(`${name}: ${errors}`);
  if (!res.ok) return fail(`${name}: HTTP ${res.status}`);
  if (!json?.data) return fail(`${name}: not a GraphQL response (HTTP ${res.status})`);

  const value = json.data[name];
  if (!isEmpty(value)) {
    console.log(`ok    ${name}`);
    return value;
  }
  if (required) return fail(`${name}: empty (no published content)`);
  warnings += 1;
  console.log(`WARN  ${name}: empty (no published content)`);
};

let articleId;
for (const c of CHECKS) {
  const value = await check(c);
  if (c.name === 'articles') articleId = value?.[0]?.documentId;
}

// The tour detail page reads a single article (findOne), which needs its own permission.
// Without an id the `articles` check above has already failed.
if (articleId) {
  await check({
    name: 'article',
    query: 'query ($documentId: ID!) { article(documentId: $documentId) { documentId } }',
    variables: { documentId: articleId },
    required: true,
  });
}

for (const [method, path] of WRITE_PROBES) {
  const { res, error } = await request(method, path, {});
  if (error) fail(`anonymous ${method} ${path}: request failed (${error})`);
  else if (res.status === 403) console.log(`ok    anonymous ${method} ${path} -> 403`);
  else fail(`anonymous ${method} ${path} -> ${res.status} (expected 403)`);
}

console.log(`\n${failures} failure(s), ${warnings} warning(s) against ${API}`);
process.exit(failures ? 1 : 0);
