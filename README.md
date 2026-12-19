# EXPRT Frontend

Next.js frontend for the EXPRT professional Q&A community prototype.

## Requirements

- Node.js 20 or newer
- npm
- A Supabase project

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable key.

3. Start the development server:

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

## Available scripts

- `npm run dev` — start the development server
- `npm run build` — build for production
- `npm run start` — serve the production build
- `npm run lint` — run ESLint

Supabase schema and migrations are maintained in the sibling `backend/` project.
