# triblood Solana Roadmap

The Solana side of triblood, in the same phase style as [ROADMAP.md](ROADMAP.md).
It lives in two workspace members: [`packages/base58`](packages/base58) (encoding,
no dependencies) and [`packages/solana`](packages/solana) (`triblood.solana`:
keys, RPC reads, SPL Token reads).

## Phase 1: Base58 ✅ (Completed)

- [x] Standalone `base58` package: `caps: []`, no dependencies, reusable outside triblood
- [x] `encode` / `decode` for any length, leading zero bytes as leading `1` characters
- [x] 256-entry digit table instead of a linear alphabet scan (the technique used by [blood58](https://github.com/echohtp/blood58))
- [x] `decode_32` / `decode_64` for public keys, blockhashes and signatures, rejecting wrong lengths
- [x] Reference vectors, Solana program ids, and a round trip over every length up to 64 bytes

## Phase 2: Keys and signatures ✅ (Completed)

- [x] Ed25519 over the swappable `crypto.Crypto` service, so the backend is the caller's choice (`provide { crypto.Unaudited }`)
- [x] `address_from_seed`, `address_from_keypair` (checks the stored public key against the seed), `sign_message`, `verify_message`
- [x] Secret seeds stay in the linear `crypto.ed25519.SecretKey` and are wiped on every path
- [x] RFC 8032 section 7.1 vector 1 pinned as a test, plus fail-closed cases for tampered input

## Phase 3: JSON-RPC reads ✅ (Completed)

- [x] `getSlot`, `getBlockHeight`, `getBalance`, `getLatestBlockhash`, `getAccountInfo`, `getMinimumBalanceForRentExemption`, `getVersion`
- [x] Generic `request(url, method, params_json)` returning the raw `result` JSON
- [x] Results read with `std.json.Cursor` (zero-copy, no struct per response shape)
- [x] Every caller-supplied address is checked as a 32-byte Base58 key before it reaches the request body, so it cannot break out of its JSON string
- [x] Method names restricted to `[A-Za-z0-9_.-]`
- [x] Live mainnet tests against `https://solana-rpc.publicnode.com`

## Phase 4: SPL Token reads ✅ (Completed)

- [x] `getTokenSupply`, `getTokenAccountBalance`, and an owner's total balance of one mint over `getTokenAccountsByOwner`
- [x] `TokenAmount` with base units, decimals and the node's formatted string
- [x] Live test against USDC on mainnet

## Phase 5: Transactions (Next)

- [ ] `Message` and `Transaction` types: header, account keys, recent blockhash, compiled instructions
- [ ] Compact-u16 (ShortVec) encoding and the full wire layout
- [ ] Message serialization, Ed25519 signing of the message bytes, signature array assembly
- [ ] System program transfer, and SPL Token transfer / transfer-checked instruction builders
- [ ] Associated Token Account address derivation (requires on-curve checks and SHA-256 PDA derivation)
- [ ] `sendTransaction`, `simulateTransaction`, `getSignatureStatuses`, confirmation polling
- [ ] Versioned (v0) transactions and address lookup tables

## Phase 6: Reads that need decoding

- [ ] Base64 account data decoded into typed accounts (SPL mint and token account layouts)
- [ ] Program-derived addresses and `getProgramAccounts` with filters
- [ ] `getSignaturesForAddress`, `getTransaction`, and parsed instruction data
- [ ] Commitment levels as a parameter on every read, not just the node default

## Phase 7: Hardening

- [ ] Timeouts, retries with backoff, and connection reuse in the HTTP layer (shared with the Ethereum provider)
- [ ] Rate-limit and `429` handling, with a second endpoint for indexed requests
- [ ] WebSocket subscriptions (`accountSubscribe`, `signatureSubscribe`)
- [ ] Property tests for Base58 and the wire encoders against reference vectors

## Known limits

- The Ed25519 backend (`crypto.Unaudited`) and Blood's cryptography generally are early pre-alpha, unaudited and not constant-time. Do not use them for production key handling.
- Public endpoints are rate limited. `https://solana-rpc.publicnode.com` refuses indexed requests (token accounts); the live token tests use `https://api.mainnet-beta.solana.com`.
- The package is read-only: it can derive keys and sign arbitrary bytes, but it cannot yet build or send a transaction.
