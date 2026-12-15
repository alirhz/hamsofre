<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/1f67046a-812b-4f8c-850f-170637e09db3

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `SESSION_SECRET`.
3. Optionally set a shared `GEMINI_API_KEY` in `.env`. Otherwise, sign in and enter your key in Account settings. A key entered in the UI is kept in that browser tab's `sessionStorage`, sent to the server only with AI requests, and cleared on logout or when the tab closes.
4. Run the app:
   `npm run dev`

## Deploy to Vercel

1. Create a PostgreSQL database (Vercel Postgres, Neon, or Supabase) and add its connection string as `DATABASE_URL`.
2. Create and connect a **public Vercel Blob** store to the project for uploaded recipe photos. Add the Blob store to Development too if you want to test uploads locally.
3. Add `GEMINI_API_KEY` and a long random `SESSION_SECRET` in the Vercel project environment variables. The Blob connection supplies its storage credentials.
4. Deploy the repository with the included `vercel.json`. The Express API is served from `api/index.ts` and database tables are created automatically on the first API request.

Signed-in users can publish recipes with a JPEG, PNG, or WebP photo (up to 5 MB). Published recipes are visible to everyone; only their creator can remove them. Broken-image recipes are hidden from browsing rather than deleted. For local photo-upload testing, connect a Blob store to Development or set `BLOB_READ_WRITE_TOKEN` in `.env`.

For local database setup, copy `.env.example` to `.env`, set the database variables, and run:

```bash
npm run db:push
npm run dev
```
