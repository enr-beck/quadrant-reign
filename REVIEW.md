# Review instructions

Failure in this repo means one of these, and each is always Important:
- A player sees what they must not see: another player's hidden data, or the full `GameState` instead of `getPlayerView` reaches a client.
- The game state gets corrupted or stops being deterministic (`Math.random`, mutation of the incoming state, an action applied without `validateAction`).
- The live server crashes, loses a season or accounts, or a token or password ends up stored or logged in plain text.

- A claim about behavior needs a file and a line as evidence.
- If a bug is part of a pattern, say so, so every case gets fixed.
- When `packages/game-core/src/protocol.ts` or the server's message handling changes, check old clients and saved games still work.
- When balancing changes, check it lives in `packages/game-core/src/constants/` and the generated tables in `docs/gameplay*.md` were regenerated.
- Skip lockfiles, the generated tables in `docs/gameplay*.md`, screenshots, and anything CI already checks (typecheck, unit tests, build, the grep rules in `ci.yml`).
- Style and naming are a Nit. Report five of those at most.
