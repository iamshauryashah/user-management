# Page Access rollout — production checklist

**Required standard:** Every application Worker must consult `/api/page-access/{page_key}` via its `AUTH_SERVICE` binding before returning private HTML, static assets, or API data. Navigation visibility alone is never authorization.

## Deployment verification

GitHub source changes and Wrangler configuration are not proof of live deployment. For each app, open **Cloudflare Workers & Pages → project → Deployments** and verify the running version contains the Page Access guard. Confirm that project name, production branch, build root and Wrangler `name` match the existing service/domain. A new Worker created under a different name does not secure the old custom domain.

| Site | Repo | Page key | Cloudflare-specific requirement | Live verification |
| --- | --- | --- | --- | --- |
| Shaurya's Websites | Landing-Page | landing | Existing production Worker named `landing` | Not verified |
| Gerry | gerrymandering | gerry | `gerry02`; legacy domain redirects to canonical first | Not verified |
| Road to 270 | Road-to-270 | road-to-270 | `presidentialsim`; static assets route through Worker | Not verified |
| QED | QED-Project-Game | qed | `qed-project-game` Worker | Not verified |
| Touchline | soccer.manager | touchline | `soccer-manager`; preserve Durable Objects | Not verified |
| League Lab | Soccer-sim | soccer-sim | `soccer-league`; **must use Worker**, not static-only Pages | Not verified |
| Battleground | Army-Game | army | Existing domain must be attached to the protected Worker, not a separate old Pages project | Not verified |
| Conquest | conquest.game | conquest | `conquest-game`; public assets via guard; private API policy at User Management gateway | Not verified |
| Feedback board | feedback | feedback | Keep `widget.js` and public `POST /api/feedback` accessible | Not verified |
| May the Best Win | midterm-uj | midterm | Build root `midterm-uj-source`; configure advanced Pages Worker or Workers with binding | Not verified |
| Soccer Penalty Stats | soccerpenaltystats | soccerpenaltystats | `soccerpenaltystats`; preserve cron/D1 | Not verified |
| Messages | message-board | message-board | `message-board` `AUTH_SERVICE`; keep R2/push | Not verified |
| Admin | user-management | admin | Protected by existing server-side admin auth | Existing implementation |
| Race to Whitehouse | No connected source found | race | Locate deployed source and add Worker enforcement | Blocked by source access |
| About Me | No connected source found | about | Locate deployed source and add Worker enforcement | Blocked by source access |

## Acceptance tests (per live deployment)

1. Use a **temporary test policy** denying Guest and Standard, while allowing Admin. Avoid locking out the only admin.
2. In a private browser, the app root, a direct static asset and a protected API return 401 (or a safe denied response) rather than content.
3. A logged-in Standard account gets 403 on those resources.
4. An Admin account can load the page and call its authorized APIs, but API-specific permissions still apply.
5. Disable the service binding in staging (never production): requests must fail closed with 503.
6. Restore the original four-role policy and confirm expected Guest/Standard/Premium/Admin access; shared widgets and navigation still work.
7. Check old hosts, direct custom domains, and Workers.dev/Pages.dev URLs for bypasses; make sure all exposed routes go through the same guard.

**Current status:** Source-level integration completed for the repositories listed above, but production deployment and behavioral authorization checks are **not verified**. Do not mark a row complete until its live Worker and policy scenarios have been observed.
