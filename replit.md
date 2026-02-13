# Replit.md

## Overview

This is a professional casino slots platform built as a full-stack web application. Features 7 games: 3D Mega Slots (Three.js), Neon Dragon 2D slots (25 paylines), Classic Gems 5×3 slots, Mines (5×5 grid), Dice (Roll Over), Plinko (pyramid peg board), and Color Rush Reactor (timing-based risk game with rotating indicator and safe zone). The frontend runs entirely client-side for gameplay logic while the backend provides an Express server with PostgreSQL database support via Drizzle ORM. The app is called "MEGA SLOTS" and includes features like adjustable bets, auto-spin, a pay table, 4 persistent jackpots, glassmorphism design, and background music/sound effects.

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

### Color Rush Reactor — Server-Authoritative Architecture
- **Server-side game engine**: `server/reactor-engine.ts` controls all outcomes via RNG + probability mapping
- **Odds Engine**: 8 progressive stages with configured P (win probability) and M (multiplier): Stage 0 P=0.55/M=1.72 through Stage 7 P=0.08/M=10.00
- **RTP**: Global target 96%, enforced via P*M < 1 at each stage
- **Stake adjustment**: Probability reduced for big bets via `effectiveP = baseP * (1 - stakeFactor * min(1, bet/stakeCap))`
- **Visual illusion**: Safe zone displayed with 18% visual padding (appears larger than actual probability)
- **API endpoints**: POST /api/reactor/start, /api/reactor/tap, /api/reactor/cashout
- **Near-miss**: Server detects near-misses using client angle proximity to safe zone edges
- **Rate limiting**: In-memory per-session rate limiter (30 taps/min)
- **In-memory round store**: Active rounds stored in Map with 10-minute cleanup
- **Database schema**: `reactorRounds` table in PostgreSQL for audit/persistence (not yet wired for writes)

### Key Design Decisions
1. **Hybrid game logic**: Most games run client-side (slots, mines, dice, plinko). Color Rush Reactor uses server-authoritative outcomes to enforce house edge and RTP.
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