# GPTW+ · AI Culture Studio (Frontend)

Angular 21 frontend prototype for AI-powered workplace-culture creative generation and
**image-provider benchmarking**.

## Stack

- Angular 21 (standalone components, signals, new control flow)
- TypeScript (strict) · SCSS design system · RxJS + `HttpClient`
- Light/dark theming via CSS custom properties

## Prerequisites

- Node 20+ and npm
- The GPTW+ backend running locally (see `../backend`). It binds `http://localhost:5000`
  and its CORS policy only allows the dev server origin **`http://localhost:4200`**.

## Run

```bash
npm install
npm start          # serves on http://localhost:4200 (required for CORS)
```

Then start the backend in a second terminal:

```bash
cd ../backend
dotnet run         # http://localhost:5000
```

Build for production:

```bash
npm run build
```

## Configuration

The backend origin lives in [`src/environments/environment.ts`](src/environments/environment.ts):

```ts
apiBaseUrl: 'http://localhost:5000'
```

> The backend returns image URLs as `https://localhost:5000/...`, but only
> `http://localhost:5000` has a listener. Every returned image URL is normalized to
> `apiBaseUrl` via `resolveImageUrl()` in
> [`src/app/core/services/media.util.ts`](src/app/core/services/media.util.ts).
> To switch to HTTPS, change `apiBaseUrl` to `https://localhost:5001` (and trust the dev cert).

### Provider wire format

The backend `ImageProvider` enum is `{ OpenAI = 1, NanoBanana = 2 }`. The provider field sent on
the wire is centralized in [`src/app/core/api/api.config.ts`](src/app/core/api/api.config.ts).
It defaults to the **string** name (`"OpenAI"`). If `/api/images/generate` rejects the string,
flip `SEND_PROVIDER_AS_STRING` to `false` to send the numeric enum value — one line, one place.

## Architecture

```
src/app
├── core/         models · api (typed services + config) · services (toast, theme, media) · interceptors
├── shared/       ui (button, card, badge, spinner, icon, empty-state, toast) · layouts (main-layout)
└── features/     generate-image · compare-models (flagship) · generate-text · history
```

## Pages

| Route       | Page           | Backend endpoint            |
| ----------- | -------------- | --------------------------- |
| `/generate` | Generate Image | `POST /api/images/generate` |
| `/compare`  | Compare Models | `POST /api/images/compare`  |
| `/text`     | Generate Text  | `POST /api/text/generate`   |
| `/history`  | History        | `GET  /api/images/history`  |
