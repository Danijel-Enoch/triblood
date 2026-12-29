This is a Blood workspace (`workspace.blood` + one `package.blood` per member under `packages/`).
Members: `packages/triblood` (Ethereum), `packages/solana` (`triblood.solana`), `packages/base58`.
Run `blood guide` for syntax/laws, `blood guide std` for typed stdlib signatures, `blood guide packages`
for manifests and workspaces, and `blood guide list` for all topics.
Run `blood check`, `blood test` and `blood lint` after edits (all auto-sync disk).
Narrow any of them to one member, for example `blood test triblood.solana`.
Live tests hit public mainnet endpoints and need network access.
