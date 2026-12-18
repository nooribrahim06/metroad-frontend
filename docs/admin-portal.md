# Admin portal implementation

The Admin Portal follows `Backend_Messages/DevAtlas_Admin_Portal_Frontend_Contract.md` and uses only its documented endpoints.

## Access control

- The shared auth flow keeps the access token in memory and sends it as a Bearer token through the shared API client. Refresh remains cookie based.
- On an administrator session, the frontend calls `GET /api/v1/auth/me` before showing the Admin navigation item.
- Every `/admin/*` route checks the session and independently verifies `user.role === "administrator"` before rendering the admin layout or requesting section data. Unauthenticated users go to sign in; other roles see access denied; verification failures fail closed.
- Admin requests retry once after a `401` by refreshing the session. `POST` requests are never automatically retried. `403` responses are surfaced without retry.
- Frontend checks are a user-interface gate. The backend must continue to authorize every request.

## Implemented sections

- Dashboard landing page with links to contract-supported areas. It intentionally does not invent dashboard counts, audit activity, ingestion state, or reports because those APIs are not in the contract.
- User search, filters, pagination, details, role assignment, account status, and recruiter company assignment.
- Company search, filters, pagination, details, create, and update. No delete action is shown.
- Technology search, pre-create duplicate search, edit, and confirmed delete. The UI does not invent category filtering or pagination.
- Career-role search, pagination, pre-create duplicate search, and confirmed delete. No edit action is shown because there is no PATCH endpoint.
- Resource review queue, station filter, pagination, and confirmed approve/reject actions.

## Local mock preview

When development browser mocks are enabled, use `admin@example.com` / `DevAtlas123!` to preview the admin workspace and its mock endpoints. The account and data exist only in development mock mode and are not real backend credentials.
