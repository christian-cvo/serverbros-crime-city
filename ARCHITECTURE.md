# Crime City runtime

## Session ownership

`apps/client/src/game/play.ts` manages the lifetime of a single session. A guest owns the room it joins, an account borrows one from the lobby, and training joins no room. A selected guest waits for an authoritative frame matching **both** the session ID and outfit. Cancellation during matchmaking releases the display immediately and closes a late reservation without disturbing a retry. Cleanup is idempotent, including on React remounts.

`scene.ts` owns simulation, world resources, input handlers and frame subscriptions. Its mount options distinguish the establishing view from benchmark sampling. `viewport.ts` owns the overlay, FPS meter, and canvas replacement; `graphics.ts` owns the Three.js renderer and device. A fallback replaces only the 3D canvas, rebinds input, and keeps the HUD and socket. The benchmark borrows the same scene without opening a connection and disposes its own display after each run.

## Multiplayer and storage

`GameRoom` runs the server-authoritative `Arena` from `packages/shared`. Join options never choose rules or disable NPCs. `tools/duel-server.cjs` injects a zombie-free simulation only in a separate loopback test process, using the real room, transport and built web client. The crew smoke test runs against a separate, normal server with NPCs.

A single server signal handler drains Colyseus (including HTTP and WebSockets) before closing SQLite. Backup callers wait for a complete SQLite snapshot. The admin API and optional monitor require a bearer session with the active `admin` role. With no private `SERVER_PASSWORD` set, administrative requests fail closed. Never expose this signing secret to players.

## Builds and integration

`pnpm build` builds workspace packages in dependency order. A clean checkout needs the shared packages built before standalone type checking. `pnpm test` runs client, server and shared tests. The generated tile mask is deliberately excluded from formatting.

The server imports `@colyseus/core` and the explicit WebSocket transport directly. Keep the 0.15 wire protocol in sync with `colyseus.js`. The version-scoped pnpm patch adapts the two old Nano ID imports to the supported named export; both Docker stages install from the same lockfile and patch. Recheck the patch before upgrading Colyseus.

CI checks integration branches and pull requests before merge. The Arena workflow builds and exports an immutable `sha-<commit>` image from `main`. Publishing that artifact does not switch the running game. Release tags are a separate operation.
