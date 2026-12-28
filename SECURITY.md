# SECURITY.md — Closed Two-Player Auth, RLS & Concurrency Rules

## 1. Closed Two-Account Authentication
- Public signups are disabled in Supabase Auth. Exactly two accounts exist in `auth.users`, pre-created manually in the Supabase Dashboard using `@isla.local` emails with Auto Confirm enabled.
- The frontend Login Gate renders only Username + Password fields (no Sign Up link) and maps `username` to `${username.trim().toLowerCase()}@isla.local` before calling `supabase.auth.signInWithPassword()`.
- Sessions persist automatically via Supabase Auth so both players stay signed in across mobile PWA launches.

## 2. Account Separation & Ownership Lock
- `player_profiles (id UUID PRIMARY KEY REFERENCES auth.users(id), username TEXT UNIQUE, display_name TEXT, avatar_config JSONB, stats JSONB, last_seen_at TIMESTAMPTZ)`
- `islands` holds a single shared island row containing `player1_id UUID REFERENCES auth.users(id)` and `player2_id UUID REFERENCES auth.users(id)`.
- A helper SQL function `is_island_member(p_island_id UUID)` returns `TRUE` only when `auth.uid() IS NOT NULL` and `auth.uid()` matches `player1_id` or `player2_id`.

## 3. Row-Level Security (RLS) Lockdown
- Enable RLS on all tables: `player_profiles`, `islands`, `island_helpers`, `island_crafting_queue`, `island_decor`, `island_greenhouse`, and `island_stickers`.
- `player_profiles`: Both island members can `SELECT` both profiles (needed to render partner nameplate/avatar); each user can only `UPDATE` their own row (`auth.uid() = id`).
- Economy tables (`islands`, `island_helpers`, `island_crafting_queue`, etc.): Allow `SELECT` only when `is_island_member(island_id)` is true. Block all direct client `INSERT`, `UPDATE`, and `DELETE` writes; route every gameplay mutation through `SECURITY DEFINER` RPCs.

## 4. Atomic Concurrency Invariants
1. Every economy RPC checks `IF NOT is_island_member(v_island_id) THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;` first.
2. Lock the parent island row before reading or modifying balances:
   `SELECT * INTO v_island FROM islands WHERE id = v_island_id FOR UPDATE;`
3. Compute all offline helper yields and crafting timer completions strictly using Postgres `now()`.
4. Batch rapid manual gathering drops on the client (flush every `1.5s` or on node break) through a server-validated `claim_gather_batch` RPC.