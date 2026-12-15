# API & Service Communication Contracts

UniSphere is a browser-rendered React application with no conventional application-server REST API. Most feature data and demo authentication are handled locally in browser storage; a small set of features call public third-party APIs, and assignment notifications use a Supabase Edge Function that sends email through Resend.

## Service Catalog

| Service | Port | Category | Purpose |
|---|---|---|---|
| UniSphere React/Vite SPA | Browser / hosting-dependent | API Layer / client | Renders the student and faculty experience; performs most feature operations locally. |
| Supabase Edge Function `send-assignment-notifications` | HTTPS / Supabase-host-dependent | Business / integration | Receives assignment and roster data and dispatches real or demo-routed email. |
| Resend Email API | HTTPS / external | Infrastructure / third party | Sends individual assignment emails and grouped demo notifications. |
| OpenStreetMap services (tiles, Overpass, Nominatim) | HTTPS / external | Infrastructure / third party | Supplies map tiles, campus points of interest, and bounded campus searches. |
| MyMemory Translation API | HTTPS / external | Infrastructure / third party | Translates UI text from English to the selected supported language. |
| Jitsi Meet (`meet.jit.si`) | HTTPS / external | Infrastructure / third party | Hosts embedded live-study video meetings through its IFrame API. |
| Razorpay Checkout | HTTPS / external | Infrastructure / third party | Provides test-mode inline or hosted checkout for the notes marketplace. |

## API Endpoints Inventory

| Service | Method | Path | Request Type | Response Type |
|---|---|---|---|---|
| Supabase Edge Function | POST | `/functions/v1/send-assignment-notifications` | JSON: assignment summary, student roster, `retryFailedOnly`; `apikey` and `Authorization` headers | JSON dispatch summary and per-student outcomes; errors use HTTP status and JSON error |
| Resend (called by Edge Function only) | POST | `/emails` | JSON email message; server-side bearer API key | JSON message id or provider error |
| OpenStreetMap Overpass (browser) | POST | `/api/interpreter` | Form-encoded Overpass query for campus bounds | JSON OSM elements |
| OpenStreetMap Nominatim (browser) | GET | `/search?format=jsonv2&limit=6&bounded=1&viewbox=…&q=…` | Campus-bounded search query | JSON place results |
| OpenStreetMap tile server (Leaflet, browser) | GET | `/{z}/{x}/{y}.png` on `{s}.tile.openstreetmap.org` | Map tile coordinates | Tile image |
| MyMemory (browser) | GET | `/get?q=…&langpair=en\|{targetLang}` | Text and target language in query | JSON translation result |
| Jitsi (browser) | GET script; embedded iframe session | `/external_api.js` and a room on `meet.jit.si` | Room name, display name, optional email, and meeting options | JavaScript IFrame API and embedded meeting |
| Razorpay (browser) | GET script; checkout or hosted page | `/v1/checkout.js` or configured Payment Page URL | Public Key ID, amount/currency, note and user metadata | Browser checkout callbacks / redirect; no server verification in this app |

The SPA itself does not expose a documented server-side REST endpoint. React Router routes are client-side navigation, not HTTP API routes.

## Management & Observability Endpoints

| Service | Endpoint | Custom Metrics (if any) |
|---|---|---|
| UniSphere SPA | None identified | None identified |
| Supabase Edge Function | `POST /functions/v1/send-assignment-notifications`; `OPTIONS` for CORS preflight | None identified |

No application Actuator, health, metrics, or OpenAPI endpoint was found.

## DTOs & Contracts

- Assignment notification requests are assembled in the browser in `assignmentsService.js`; the Edge Function declares `IncomingAssignment` and `IncomingStudent` interfaces. The response is a dispatch summary containing counts, flags, and per-student outcomes.
- Most app feature data has no network DTO contract because assignments, roster, authentication profiles, notes, attendance, and other demo state are stored in browser storage: `localStorage`, `sessionStorage`, and IndexedDB for some note-file binaries.
- No generated API client, OpenAPI/Swagger document, protobuf schema, or GraphQL schema was found.
- JSON is serialized with `JSON.stringify` / parsed with `response.json()`; no custom serializer configuration was found.

## Communication Patterns

- **Main application path:** Browser UI → local service modules → browser storage. Operations such as demo login, roster edits, attendance/marks changes, assignment creation/submission/grading, and most notes operations do not call a backend. Despite the helper name, `fetchClassesFromSupabase()` currently returns locally initialized classes; it does not make a Supabase request.
- **Browser platform APIs:** The app uses Web Storage and IndexedDB for persistence, `FileReader` for local uploads/previews, Geolocation for optional map positioning, and `navigator.mediaDevices.getUserMedia` for meeting camera/microphone access. These are browser/device APIs, not app HTTP endpoints; geolocation and media access are permission-controlled by the browser.
- **Assignment notification path:** When a teacher publishes an assignment, the frontend loads the local roster and class metadata, then POSTs the assignment and student payload to the configured Supabase Edge Function. The function validates the payload and sends one Resend request per eligible real email. Demo placeholder emails are not contacted; their represented students are grouped into one message sent to `DEMO_EMAIL_RECIPIENT`. The function returns counts and per-student status; the frontend saves that summary/log locally. The UI can explicitly retry failed notifications. There is in-flight request deduplication in the browser, but no general automatic retry or circuit breaker.
- **Maps:** Leaflet fetches OpenStreetMap tiles. Campus POIs are loaded from Overpass and cached in memory/session storage; search is debounced and queries Nominatim, bounded to the campus area. Requests can be aborted when the UI changes/unmounts. Network/non-OK failures yield no POIs/search results.
- **Translation:** The browser calls MyMemory for uncached strings. It caches results in memory and local storage, deduplicates in-flight requests, and limits itself to three concurrent calls. On a failed request or provider warning it returns the original text.
- **Live study:** The browser loads Jitsi's external script, then embeds a room using the IFrame API. The browser requests local camera/microphone permissions; meeting media is handled by Jitsi, not by an app server.
- **Payments:** Razorpay Standard Checkout is loaded in the browser when a valid public Key ID is configured; otherwise the configured hosted Payment Page is used. Purchase/access state is updated locally from the browser checkout callback or user flow. This is explicitly a frontend-only test demo: the app does not create orders on a trusted server or verify payment signatures server-side.
- **Service discovery / gateway / resilience:** No API gateway, service discovery, client load-balancing, or general circuit-breaker policy was found. Third-party URLs are called directly by the browser except Resend, which is called from the Supabase function.
- **Authentication / transport:** The active app authentication is demo/local browser authentication (`isDemoAuth: true`); it is not a Supabase Auth session. The Edge Function is invoked over HTTPS with the configured Supabase key in headers. Its CORS response allows `*` unless `ALLOWED_ORIGINS` is configured to restrict origins. The Resend secret is read server-side from function environment variables.
- **Supabase SQL artifacts:** The repository contains Supabase database, Auth, storage, and RLS migrations, including RPC definitions, but the current frontend has no Supabase client dependency and the feature services inspected do not invoke those database/storage APIs. Treat those migration contracts as provisioned/intended backend artifacts, not as the active data flow described above.

## Service Technology Matrix

| Service | Web | Data Access | Discovery | Gateway | Actuator | Cache | Metrics |
|---|---|---|---|---|---|---|---|
| UniSphere SPA | React / Vite | Browser `localStorage` / `sessionStorage` | None | None | None | Browser storage and in-memory caches | None identified |
| Supabase Edge Function | Deno `Deno.serve` | No database access in this function | None | None | None identified | None identified | None identified |
| External providers | Provider APIs / embedded SDKs | Provider-managed | Direct fixed hostnames | None | Provider-managed | App-side caching only for translation and Overpass results | Not configured in app |

## Service Communication Sequence

The main cross-service flow is assignment notification. Assignment and roster state are read from browser storage; only notification delivery crosses the network.

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Teacher as "Teacher Browser"
    participant App as "UniSphere SPA"
    participant Store as "Browser Storage"
    participant Edge as "Supabase Edge Function"
    participant Resend as "Resend Email API"

    Teacher->>App: Publish assignment
    App->>Store: Read assignment and local roster
    Store-->>App: Assignment, classes, student emails
    App->>Edge: POST assignment and students
    Edge->>Edge: Validate request and filter recipients
    loop Each eligible real student
        Edge->>Resend: POST email
        Resend-->>Edge: Message id or error
    end
    opt Demo placeholder students exist
        Edge->>Resend: Send grouped demo email to configured test inbox
        Resend-->>Edge: Message id or error
    end
    Edge-->>App: Dispatch counts and recipient results
    App->>Store: Save notification summary and logs
    App-->>Teacher: Show delivery results
```
