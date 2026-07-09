# GPTW Plus API - Backend

Web API for the GPTW Plus Activate module with AI image generation capabilities.

## Prerequisites

- .NET 8 SDK or later
- OpenAI API key

## Setup

### 1. Configure the OpenAI API key

The OpenAI text key is read from `OpenAI:ApiKeyText`. All `appsettings*.json` files are
gitignored (see `backend/.gitignore`), so secrets are **never committed** — supply the key
one of three ways. The app fails fast at startup with a clear message if it's missing.

**Local development — gitignored `appsettings.json`** (current default): keep the key in the
local, untracked `backend/appsettings.json`.

**Local development — user-secrets** (the project declares a `UserSecretsId`):

```bash
cd backend
dotnet user-secrets set "OpenAI:ApiKeyText" "sk-proj-..."
```

**Production / CI — environment variable** (double-underscore binds to `OpenAI:ApiKeyText`):

```
OPENAI__APIKEYTEXT=sk-proj-...
```

On Render, add `OPENAI__APIKEYTEXT` as a service environment variable.

> ⚠️ **Security:** the local `appsettings.json` holds live secrets (OpenAI text/image/video,
> NanoBanana, Supabase anon key, database password). It is gitignored and not in git history,
> but if that file is ever shared or leaked outside the repo, rotate the affected keys.

### 2. Install Dependencies

```bash
dotnet restore
```

### 3. Run the API

```bash
dotnet run
```

The API will start on `http://localhost:5000` and Swagger UI will be available at `http://localhost:5000/swagger`.

## API Endpoints

### Health Check
- **GET** `/health` - Returns API health status

### Image Generation
- **POST** `/api/activate/image-generation` - Generate an image using OpenAI

**Request body:**
```json
{
  "prompt": "A professional workplace culture image",
  "size": "1024x1024",
  "quality": "standard",
  "n": 1,
  "model": "gpt-4o"
}
```

**Response:**
```json
{
  "imageId": "abc123def456",
  "model": "gpt-4o",
  "prompt": "A professional workplace culture image",
  "fileName": "abc123def456.png",
  "publicUrl": "/generated/abc123def456.png",
  "base64": "iVBORw0KGgoAAAANS..."
}
```

## Generated Images

Generated images are stored in `wwwroot/generated/` and accessible via `/generated/{fileName}` URL.

## CORS Configuration

Frontend is configured to access this API from `http://localhost:4200`.

## Project Structure

```
backend/
├── Models/                 # DTOs and domain models
├── Services/               # Business logic and integrations
├── Properties/            # Project properties
├── wwwroot/              # Static files and generated images
├── Program.cs            # Main application entry point
├── appsettings.json      # Configuration
└── README.md             # This file
```
