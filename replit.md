# Replit.md

## Overview

This is a professional casino slots platform built as a full-stack web application. Features 6 games: Mines (5×5 grid), Dice (Roll Over), Plinko (pyramid peg board), Color Rush Reactor (timing-based risk game), Chicken Crash (crash-style game, 96% RTP), and Keno (8×5 grid, 3 difficulty modes). The app is called "MEGA SLOTS" with glassmorphism design and background music/sound effects.

### Administration Hierarchy
- **Master Dashboard** (`/master`): Top-level admin controlling everything — distributors, shops, cashiers, players, games, transactions, spins, jackpots. Login: master/Master123! (auto-seeded). Route: `/api/master`.
- **POS Admin** (`/pos`): Distributor-level admin managing shops (CRUD, deposit/withdraw, statistics). Route: `/api/pos`.
- **Shop Dashboard** (`/pos` with shop login): Shop-level admin managing player accounts, cashiers, transactions, jackpots, API service. Route: `/api/shop`.
- **Cashier Dashboard** (`/pos` with cashier login): Limited shop dashboard — only account management + account history. Cashiers created by shops.
- **Casino** (`/`): Player-facing casino with PIN login (account number), 6 games, balance/totalWin tracking.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript, bundled via Vite
- **3D Rendering**: Three.js via `@react-three/fiber` (React Three Fiber) and `@react-three/drei` for helper components
- **State Management**: Zustand stores (no Redux) — three main stores:
  - `useSlots` — manages slot machine state (balance, bet, reels, spinning, payouts)
  - `useGame` — manages game phase (ready/playing/ended)
  - `useAudio` — manages sound effects and background music
- **UI Components**: shadcn/ui component library (Radix UI primitives + Tailwind CSS + class-variance-authority)
- **Styling**: Tailwind CSS with CSS custom properties for theming (HSL color system)
- **Shader Support**: GLSL shaders via `vite-plugin-glsl`
- **Asset Handling**: Supports `.gltf`, `.glb`, `.mp3`, `.ogg`, `.wav` files as assets
- **Path Aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript, executed via `tsx` in development
- **HTTP Server**: Node's `createServer` wrapping Express (supports WebSocket upgrades)
- **API Pattern**: All API routes should be prefixed with `/api`
- **Dev Server**: Vite dev server middleware integrated into Express for HMR in development
- **Production Build**: Vite builds client to `dist/public`, esbuild bundles server to `dist/index.cjs`
- **Static Serving**: In production, Express serves the built client files with SPA fallback

### Data Storage
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: `shared/schema.ts` — shared between client and server
- **Current Schema**: Basic `users` table with `id`, `username`, `password`
- **Schema Validation**: `drizzle-zod` for generating Zod schemas from Drizzle tables
- **Storage Layer**: `server/storage.ts` defines an `IStorage` interface with a `MemStorage` in-memory implementation currently in use. This should be swapped to a database-backed implementation (`DatabaseStorage`) when connecting to PostgreSQL.
- **Migrations**: Drizzle Kit configured to output migrations to `./migrations` directory. Use `npm run db:push` to push schema changes.

### Build System
- **Development**: `npm run dev` runs `tsx server/index.ts` with `NODE_ENV=development`, which sets up Vite middleware for HMR
- **Production Build**: `npm run build` runs a custom build script (`script/build.ts`) that:
  1. Builds the client with Vite
  2. Bundles the server with esbuild, externalizing most dependencies except a curated allowlist
- **Production Start**: `npm start` runs `node dist/index.cjs`
- **Type Checking**: `npm run check` runs `tsc`

### Key Design Decisions
1. **Client-side game logic**: All slot machine logic (RNG, payout calculations, balance management) runs in the browser via Zustand stores. There's no server-side game validation — this is a demo/entertainment app, not a real gambling platform.
2. **Shared schema directory**: The `shared/` directory contains code used by both client and server, primarily the database schema and types.
3. **In-memory storage default**: The app starts with `MemStorage` to work without a database. When a database is needed, implement `DatabaseStorage` using Drizzle ORM and swap the export in `server/storage.ts`.
4. **Component library**: Uses the shadcn/ui pattern where UI components are copied into `client/src/components/ui/` and can be customized directly.

## External Dependencies

### Database
- **PostgreSQL**: Required for persistent storage. Connection via `DATABASE_URL` environment variable.
- **Drizzle ORM**: Database toolkit for type-safe queries and schema management.
- **connect-pg-simple**: PostgreSQL session store for Express sessions (available but not yet wired up).

### Frontend Libraries
- **React Three Fiber / Drei / Postprocessing**: 3D rendering ecosystem for the slot machine visualization
- **@tanstack/react-query**: Server state management for API calls (configured in `client/src/lib/queryClient.ts`)
- **Radix UI**: Headless UI primitives powering the shadcn/ui component library
- **Tailwind CSS**: Utility-first CSS framework
- **Zustand**: Lightweight state management

### Audio
- Sound files expected at `/sounds/background.mp3`, `/sounds/hit.mp3`, `/sounds/success.mp3` in the client public directory

### Fonts
- Inter font via `@fontsource/inter` and a JSON font file at `/fonts/inter.json` for Three.js text rendering