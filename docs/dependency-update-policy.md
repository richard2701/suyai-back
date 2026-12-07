# Dependency update policy

Dependabot checks for npm packages and GitHub Actions on the first day of each month. A regular version update must be at least seven days old before Dependabot proposes it. The cooldown and monthly schedule apply to version updates. Dependabot security updates can open as soon as a fix is available. See the [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference).

GitHub reads the Dependabot configuration from the default branch (main). Version update PRs target develop.

Keep the Strapi packages in one group so they upgrade together. Keep other npm minor and patch updates grouped. Review Strapi major upgrades separately, and keep the documented GraphQL and TypeScript compatibility exclusions until Strapi supports those majors. GitHub Actions keep their own PR limit.

## Reviewing updates

- For direct npm dependencies, use stable versions. If a prerelease is necessary, record the package, exact version, reason and condition for returning to a stable release in the PR.
- In each dependency PR, review `package.json`, the resolved versions in `yarn.lock`, and any action references. Check the publication date when reviewing a manual version update. Review new transitive prereleases against the parent package's dependency range before accepting them.
- Require CI's type-check and unit tests, and run `yarn build` when changing npm dependencies to verify the Strapi admin bundle.

## Existing prereleases

The lockfile review on December 7, 2026 found no direct prereleases and three transitive prereleases. These are acceptable while their parent packages still require the documented versions or ranges.

| Package and resolved version | Parent dependency and reason |
| --- | --- |
| `@polka/url@1.0.0-next.28` | `sirv` requests `^1.0.0-next.24`. Keep the version selected within that range. |
| `@rolldown/pluginutils@1.0.0-beta.27` | `@vitejs/plugin-react-swc@3.11.0` pins this version. A separate stable copy is resolved for consumers that request it. |
| `gensync@1.0.0-beta.2` | `@babel/core` requests `^1.0.0-beta.2`. Keep the version selected within that range. |

## Publication dates for recent updates

Dates come from the npm registry's `time[version]` field. Age at merge is descriptive. The cooldown applies before Dependabot opens a regular update PR.

| PR | Updated package(s) and version | Published (UTC) | Merged (UTC) |
| --- | --- | --- | --- |
| [#146](https://github.com/richard2701/suyai-back/pull/146) | Seven Strapi packages at `5.63.0` | 2026-11-18 | 2026-11-29 |
| [#150](https://github.com/richard2701/suyai-back/pull/150) | `@tabler/icons-react@3.53.0`, `styled-components@6.7.0` | 2026-11-24 | 2026-11-30 |
| [#150](https://github.com/richard2701/suyai-back/pull/150) | `vitest@5.1.2` | 2026-11-25 | 2026-11-30 |
| [#150](https://github.com/richard2701/suyai-back/pull/150) | `resend@6.40.1`, `@types/node@26.6.11` | 2026-11-26 | 2026-11-30 |
| [#151](https://github.com/richard2701/suyai-back/pull/151) | Seven Strapi packages at `5.64.0` | 2026-11-25 | 2026-11-30 |

The seven Strapi packages are `@strapi/plugin-cloud`, `@strapi/plugin-graphql`, `@strapi/plugin-users-permissions`, `@strapi/provider-email-nodemailer`, `@strapi/provider-email-sendgrid`, `@strapi/provider-upload-cloudinary`, and `@strapi/strapi`. The versions in #150 and #151 were less than seven days old even at merge.
