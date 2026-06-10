# Instaread WordPress API (REST + config)

Modular REST API and config for the Instaread plugin. Used by the React dashboard and by includes/sync.

## Structure

- **`config/`** – Environment, option keys/defaults, and shared permission helper.
  - `env.php` – Debug, production check, remote API base URL.
  - `options.php` – Option names (`INSTAREAD_OPTION_*`) and `instaread_wpapi_default_settings()`.
  - `permissions.php` – `instaread_wpapi_can_manage($request)` for REST and future use.
- **`routes/rest-routes.php`** – Registers all REST routes under `instaread/v1`; uses shared permission callback.
- **`handlers/`** – One class per resource; only business logic, no option key strings (use `config/options.php`).
- **`services/`** – Shared logic (e.g. `settings-mapper.php`: form data ↔ settings).

## Bootstrap

`bootstrap.php` loads, in order:

1. `config/env.php`
2. `config/options.php`
3. `config/permissions.php`
4. `routes/rest-routes.php` (which requires handlers and services as needed)

Then it calls `Instaread_Rest_Routes::register()`.

## Adding a new endpoint

1. Add a handler in `handlers/` (e.g. `my-feature-handler.php`) with static methods for each method (GET/POST).
2. In `routes/rest-routes.php`: `require_once` the new handler, then add a `register_rest_route(Instaread_Rest_Routes::NAMESPACE, '/my-path', [...])` with `permission_callback` => `[Instaread_Rest_Routes::class, 'permission_callback']`.
3. Use option names from `config/options.php` (add new constants there if you add new options).

## Scalability notes

- **Option keys** – Add new options in `config/options.php` so they stay in one place.
- **Permissions** – Use `instaread_wpapi_can_manage($request)` for any new REST or webhook that should mirror dashboard access.
- **Settings shape** – When the React form grows, consider splitting `settings-mapper.php` into smaller mappers (e.g. by section) and composing in the handler.
