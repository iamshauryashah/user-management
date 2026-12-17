# Shaurya's Websites — User Management

One identity. One login. Many experiences.

Cloudflare Worker + D1 + Better Auth MVP for platform-wide email/password signup, login, logout and one unique public avatar name across all games.

## Scope

- Guests can browse and play public games without authentication.
- Registered users have one permanent platform ID and persistent session.
- Each account uses a unique case-insensitive email and optional unique case-insensitive avatar name (3–24 letters, numbers, underscores).
- Avatar names are shared across applications; game-specific team names remain application-owned.
- Passwords require at least 12 characters. Better Auth handles credential hashing and session tokens.
- Reserved names: admin, administrator, root, system, support, moderator, shaurya, staff, official.
- Sign-in/up rate limiting is persisted in D1. Logout invalidates the active session.
- User types are now modeled as **guest**, **standard**, **premium**, and **admin**. Subscription purchases/billing, password reset email, and email verification are not implemented yet.
- `guest` = no authenticated session; `standard` = signed in without premium/admin flags; `premium` = signed in with premium; `admin` = signed in with admin role (takes display precedence).
- Admin role and premium status are **independent**: an admin can also be premium. Each flag defaults to false, including for previously created accounts.

## Cloudflare setup

1. Run `npm install`.
2. Run `npx wrangler d1 create user-management`, and paste its `database_id` into `wrangler.toml`.
3. Generate a high-entropy secret: `openssl rand -base64 48`.
4. For local use: copy `.dev.vars.example` to `.dev.vars`, replace its secret, and run `npm run db:local` then `npm run dev`. Visit `http://localhost:8787`.
5. For production: `npx wrangler secret put BETTER_AUTH_SECRET`, then `npm run db:remote` and `npm run deploy`. Add `auth.shauryaswebsites.com` as the custom domain in Cloudflare Workers settings.
6. Set your Cloudflare DNS / custom domain to serve HTTPS before testing production login.

**Do not commit** your real secret or production D1 database ID if you prefer to keep deployment details private (the database ID is not a password). Never commit `.dev.vars`.

### Access model and migration

**Before deploying code that reads user types**, apply the new migration (the initial migration is already installed):

```bash
npx wrangler d1 migrations apply user-management --remote
```

Migration `0002_user_types.sql` creates `user_access`, keyed by the permanent `user.id`. Existing accounts require no backfill: a missing row means **standard**. Signup never accepts role or premium entitlement fields.

`GET /api/me` returns `null` for guests, or an authenticated profile with `userType` (`standard`, `premium`, or `admin`), `isAdmin` and `isPremium`. Access checks must always run on trusted servers, not on the widget's UI state.

**Bootstrap an administrator only through authorized database administration, never by modifying client-side fields.** For a verified target account, run this from the secure Wrangler environment with the correct user ID substituted:

```sql
INSERT INTO user_access (user_id, is_admin, is_premium, updated_at)
VALUES ('EXISTING_USER_ID', 1, 0, unixepoch())
ON CONFLICT(user_id) DO UPDATE
SET is_admin = 1, updated_at = unixepoch();
```

To assign premium manually for initial testing, use the same approach with `is_premium = 1`, without modifying `is_admin`. Only account administrators should perform these changes. Later, subscription billing will update entitlements via verified server-to-server events. No self-service role upgrade endpoint exists.

### Health check

`GET /health` returns a JSON status. `GET /api/me` returns the signed-in user's ID, email and avatar name, or `null` when guest. `GET /api/avatar-availability?name=Example` checks a name. Better Auth runs at `/api/auth/*`.

### Integration approach

The account UI and shared glass widget are hosted at `auth.shauryaswebsites.com`. Public applications load a single shared `widget.js` script; login/signup/logout stay inline. Individual applications still own gameplay permissions and progress, keyed by the immutable user ID rather than email or avatar name.

Better Auth is configured for cross-subdomain cookies for `shauryaswebsites.com`. **The legacy `shauryaswebsite.com` domain is a separate site** and requires a deliberate redirect/code-exchange or proxy-based SSO solution, not shared cookies. Do not use third-party-cookie-based SSO.

### Security / production readiness

Before opening public signup: verify deployment using real D1, check dependency/runtime compatibility, exercise rate limiting, duplicate-email and duplicate-avatar races, and test login/logout in Safari, Chrome and Firefox. Configure Cloudflare WAF / bot protections if abuse emerges. Email ownership is **not yet verified**; do not use email as proof of ownership for privileged actions. Add recovery and verification before handling purchases.

The migration is kept in `migrations/0001_initial.sql`; changes to Better Auth's schema must be accompanied by a new migration.

## Admin dashboard

The administrative directory is available at **https://auth.shauryaswebsites.com/admin** after deploying the current Worker.

It offers read-only user directory search (50 results per page), avatar/email/creation date, and explicit **Save** controls to grant or revoke Premium and Admin privileges. Admin status and Premium status remain independent. A user cannot remove their own admin role; the server also prevents removing the last administrator. Each API operation checks the Better Auth session and a server-owned admin flag. Admin mutations require JSON and an exact same-origin request.

**Bootstrap the first administrator once through D1, not through public sign-up:**

1. Register the intended admin account normally using the login widget or first-party account page.
2. In Cloudflare D1, run a SELECT to verify its email and user ID:

```bash
npx wrangler d1 execute user-management --remote --command "SELECT id, email, avatar_name FROM user WHERE email = 'YOUR_EMAIL@example.com' COLLATE NOCASE;"
```

3. Only after confirming the intended account and ownership, grant the role by email. Replace the email in the following command with the verified account's email:

```bash
npx wrangler d1 execute user-management --remote --command "INSERT INTO user_access (user_id, is_admin, is_premium, updated_at) SELECT id, 1, 0, unixepoch() FROM user WHERE email = 'YOUR_EMAIL@example.com' COLLATE NOCASE ON CONFLICT(user_id) DO UPDATE SET is_admin=1, updated_at=unixepoch();"
```

4. Log in to the same account at `auth.shauryaswebsites.com`, then open `/admin`. Do not share credentials or password hashes.

The directory is restricted to authenticated admins; visiting `/admin` does not grant privileges. Admin activity auditing and stronger admin authentication (e.g., MFA) should be implemented before delegating privileges broadly.

### Gerry saved maps integration

Gerry's canonical origin (`https://gerry.shauryaswebsites.com`) uses the same
first-party session as the account widget. Its own Worker verifies the session
through a service binding to this Worker and owns all map storage; authentication
does not store game state. The member menu includes a **My Gerry maps** link.
Gerry can open the existing inline account panel by dispatching
`window.dispatchEvent(new CustomEvent('shaurya:auth-open'))`; account changes
continue to use the existing `shaurya:auth-changed` event. No login UI is copied
into Gerry.

The lockfile records compatible Better Auth/Drizzle dependencies; use `npm ci`
for reproducible installs. Run `npm run typecheck` before deploying.

## Central website access matrix

The **People & access** dashboard includes a **Page access** matrix for Guest, Standard, Premium, and Admin. Every site defaults to allowing all roles. Administrators can save per-page policy in D1.

Before using it, apply the new schema migration to production:
```bash
git pull origin main
npx wrangler d1 migrations apply user-management --remote
```
The migration `0003_page_access.sql` is additive. It does not change existing users, accounts, or saved maps.

The Admin Dashboard is a non-editable special case: the server requires an active administrator session before serving `/admin`, `/admin/`, or `/admin.html`, and all admin APIs independently authorize requests. The landing page's Admin tile is hidden by default and shown after the shared account widget reports an administrator.

**Important deployment boundary:** the matrix stores policy and the central `GET /api/page-access/{key}` endpoint evaluates it based on a real session. This does **not** automatically protect HTML/assets or APIs served by other Workers or static hosts; those sites must enforce the decision server-side. The matrix UI explicitly warns about this. Do not restrict another site expecting effective security until its Worker/edge middleware has been integrated, deployed, and tested. Same-site cookies do not span `shauryaswebsites.com` and `shauryaswebsite.com`; use the canonical domain or a deliberate SSO flow for restricted legacy sites.


## Feature access matrix

The administrator-only dashboard also has a **Feature access** matrix immediately below **Page access**. It governs actions inside games independently of page visibility.

The first feature is `touchline-auto-ready`, with these initial effective permissions:

| Feature | Guest | Standard | Premium | Admin |
| --- | --- | --- | --- | --- |
| Touchline · Auto-ready | No | No | Yes | Yes |

Apply migration `0004_feature_access.sql` once, **before** deploying the Worker and Touchline changes:

```bash
git pull origin main
npx wrangler d1 migrations apply user-management --remote
```

Admins can edit each role's permission using `GET /api/admin/features` and `POST /api/admin/features/:key`. All mutations require a verified administrator session and same-origin JSON POST. The effective entitlement is returned by `GET /api/feature-access/touchline-auto-ready`, based on the authenticated session and D1 policy, not a client-supplied role. Touchline's Worker uses a Cloudflare service binding (`AUTH_SERVICE`) to verify permission when Auto-ready is enabled. Premium billing remains out of scope; manually assigned `is_premium` or `is_admin` determines the initial eligibility.

The UI disables the Auto-ready configuration button for ineligible accounts with a native hover tooltip **Upgrade to Premium**. Stopping an already active timer remains possible for account safety.

**Operational note:** Previously scheduled Auto-ready timers are not automatically cancelled on entitlement changes; revocation blocks new/updated activation. A follow-up timer-owner linkage and revocation check is required for immediate cancellation of existing scheduled timers.

## Shared login for application services

The common authenticator is the existing Better Auth service at `auth.shauryaswebsites.com`, created by `makeAuth`. The shared account widget, session cookies, signup, login and logout remain owned by this service.

`src/application-access.ts` converts the session verified by that same authenticator into the minimal platform identity for a private application service binding. It does not implement another authenticator. Application adapters such as `src/conquest.ts` handle route mapping; they do not validate passwords or sessions themselves. The `CONQUEST` binding targets the private `AuthenticatedGame` entrypoint. Only verified user ID and avatar metadata are passed; cookies and credentials are never passed to the game. There is no game-to-auth callback.

Applications own their game records and authorization. Public application endpoints must not trust client-supplied identity headers. Conquest's public Worker serves assets and health; multiplayer API access is exclusively through the common account service.

## Platform standard: enforce Page Access at the Worker boundary

Every application **must** check the centrally stored page policy before serving protected HTML, static assets, or application APIs. Hiding a tile in the landing page or shared launcher is not authorization. The authoritative policy is `GET /api/page-access/{page_key}` from the `user-management` Worker, using the visitor's session cookie. The page keys come from `src/page-catalog.ts`.

- Bind `AUTH_SERVICE` to the `user-management` Worker; use a Cloudflare **service binding**, not a browser-side fetch. Forward the incoming `Cookie` header only; never trust a role passed by the browser.
- Call the policy before application logic. Return HTTP 401 for denied guests, 403 for denied logged-in accounts, and 503 (fail closed) when the policy cannot be checked. Use `Cache-Control: no-store` for decisions and denied responses. Never cache private content as public.
- For Workers with static assets, configure `assets.run_worker_first = true`, otherwise direct asset URLs can bypass the check. Inspect alternate domains and Worker preview URLs too.
- Keep shared infrastructure (authentication, Navigation launcher, and the embedded Feedback submission widget) functioning independently of access to their host's UI. Document any intentionally public endpoint explicitly; administrative operations still require their own server-side authorization.
- A settings change in the Admin Console applies to all subsequent requests after deployment; the game/application remains responsible for its own in-game authorization.
- Verify with unauthenticated, Standard, Premium and Admin sessions: direct HTML load, a static asset, and at least one API operation. Test policy-service failure and confirm the response is 503, not permissive.

This is a mandatory integration standard for new apps and for existing applications whenever their Worker is modified. Do not mark an app compliant unless the policy check runs before content/API response on the deployed Worker.
