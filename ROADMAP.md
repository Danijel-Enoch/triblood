# triblood Roadmap

A detailed plan for implementing a full viem/ethers.js rewrite in Blood language.

> **Status, 2026-12-29.** Phases 1 through 6 are implemented and checked
> against ethers v6 vectors, together with work this plan did not originally
> name: EIP-1559 transactions, EIP-191 and EIP-712 signing, public key
> recovery, EIP-55 addresses, unit parsing and formatting, BIP-39 mnemonics,
> BIP-32/44 derivation, a wallet type that keeps its key in a wiped `Secret`,
> a generic contract layer, and a WebAssembly build for wallet extensions.
> What remains is listed under **Still open** at the end; the phase sections
> below are kept as the original plan.

## Phase 1: Core Infrastructure ✅ (Completed)

### Completed
- [x] Package scaffolding with `blood new triblood`
- [x] `package.blood` with `http` dependency (Blood std packages) and capability grants; `package.lock` locks `http`, `html`, `schedule`, `tls`, `tls.io`
- [x] Addresses, hashes and 256-bit amounts represented as plain arrays (`[u8; 20]`, `[u8; 32]`, `[u64; 4]`) across the modules
- [x] `main()` entry point with `std.sys.Stdio` effects (`main.blood` demo: derives an address from a private key and queries Ethereum mainnet over the public RPC endpoint)
- [x] Test framework with `blood test` (offline unit tests + live mainnet tests)
- [x] Hex utilities in `rpc/hex.blood` (`parse_u64`, `parse_u256`, `parse_bytes`, `parse_address`, `to_hex`, `to_hex_prefixed`, `u256_to_hex`)
- [x] `INSTALL.md` and `README.md` documentation
- [x] GitHub repository: `Danijel-Enoch/triblood` (branch `main`)

### Foundations (Completed)
- [x] Basic type-checked package structure
- [x] Blood syntax mastery (effects `needs`/`fails`, `test` blocks, struct patterns)

---

## Phase 2: secp256k1 Cryptography (Address Derivation Done; Signing Pending)

### Tasks
1. **[x] Implement secp256k1 elliptic curve operations (pure Blood)**
   - [x] Point addition and scalar multiplication (`crypto/secp256k1.blood`: Jacobian `JPoint`, `point_double`, `point_add`, `scalar_mul`, `to_affine`, `is_on_curve`; n·G = infinity verified)
   - [x] Private key to public key derivation (`public_key_point`, `public_key_bytes`, `is_valid_scalar`, `InvalidPrivateKey`)
   - [x] Public key to Ethereum address derivation (keccak-256 via `std.crypto.keccak256` of 64-byte `x || y`, last 20 bytes: `address_from_public_key`, `address_from_private`)
   - [x] Field arithmetic in `crypto/u256.blood` (4 little-endian `u64` limbs, add/sub with carry/borrow, wide multiply, reduction modulo P, modular add/sub/mul/pow/inv, big-endian bytes; wrapping ops avoid overflow traps)
   - [x] Reference vectors for G, 2G, 3G, 5G, 0xdeadbeef·G and known private-key → address vectors; offline unit tests (`crypto/u256_tests.blood`, `crypto/secp256k1_tests.blood`)

2. **Integration**
   - [x] Pure-Blood implementation (no C FFI / libsecp256k1 needed for curve ops)
   - [x] Address derivation: `address_from_private(priv_key: [u8; 32]) -> [u8; 20]`
   - [ ] ECDSA signing: `sign_transaction(priv_key, tx) -> Signature` (not implemented yet)
   - [ ] Signature recovery / verification: `recover_signature`, `verify_signature` (not implemented yet)

3. **Deliverables**
   - [x] `crypto/secp256k1.blood` with curve operations and address derivation
   - [x] Unit tests for crypto operations (offline vectors)
   - [ ] `fn verify_signature(msg: Hash, sig: Signature, addr: Address) -> bool` (pending signing/recovery)
   - [ ] ECDSA signing and recovery (pending)

### Technical Details
- Modular arithmetic is implemented in pure Blood using wrapping `u64` ops and 64x64→128 bit multiplies; reduction uses 2^256 ≡ K = 2^32 + 977 (mod P) folding
- Point arithmetic uses Jacobian coordinates (`dbl-2009-l`, `add-2007-bl` with doubling/negation handling on H == 0)
- `keccak256` comes from `std.crypto.keccak256`
- Signing (ECDSA) and signature recovery still need to be added on top of these primitives

---

## Phase 3: JSON-RPC HTTP Provider (Read-Only Done; Hardening Pending)

### Tasks
1. **HTTP Client Implementation**
   - [x] Use the native `http` package (`http.ClientRequest` / `http.Client.execute`) with capability grants in `package.blood`; no `curl` / `std.sys.Process` calls
   - [ ] Support connection pooling (keep-alive)
   - [ ] Handle timeouts and retries
   - [ ] Support multiple providers (Infura, Alchemy, QuickNode)

2. **JSON-RPC Methods** (JSON-RPC 2.0 over HTTPS)
   - [x] `eth_blockNumber` (`block_number`)
   - [x] `eth_chainId` (`chain_id`)
   - [x] `eth_gasPrice` (`gas_price`)
   - [x] `eth_getBalance` (`get_balance`)
   - [x] `eth_getTransactionCount` (`get_transaction_count`)
   - [x] `eth_call` (`call`, returns raw ABI bytes)
   - [x] Generic `request(url, method, params_json)`
   - [ ] `eth_getBlockByNumber` - block data by number or "latest"/"pending"/"finalized"
   - [ ] `eth_getTransactionByHash` - get transaction data
   - [ ] `eth_sendTransaction` - broadcast signed tx
   - [ ] `eth_estimateGas` - estimate gas limit
   - [ ] `eth_getLogs` - get past events
   - [ ] `eth_getTransactionReceipt` - get tx receipt

3. **Provider Architecture**
   - [x] Stateless URL-based helpers in `rpc/provider.blood`
   - [x] JSON-RPC 2.0 envelope decoding with `std.json` (`@derive(std.Json)`) and `RpcError { message }` surfaced on RPC errors / non-200 HTTP
   - [ ] `struct Provider { url: str, session: HttpSession }` and `new_provider(url, api_key)`
   - [ ] Typed error-code mapping (RPC error codes to distinct Blood `fails`)

4. **Deliverables**
   - [x] `rpc/provider.blood` with JSON-RPC methods (needs `http.Client` service, e.g. `provide { http.Client.Host }`)
   - [x] `rpc/hex.blood` hex parsing/formatting utilities
   - [x] `rpc/abi.blood` ABI selector, encode/decode helpers
   - [x] `contracts/erc20.blood` ERC-20 read helpers (`symbol`, `name`, `decimals`, `total_supply`, `balance_of`)
   - [x] Live Ethereum mainnet integration tests (`rpc/live_tests.blood`, `contracts/erc20_live_tests.blood`) against `https://ethereum-rpc.publicnode.com`
   - [ ] Working Infura/Alchemy integration tests
   - [ ] Automatic retry on network errors (exponential backoff)

### Technical Details
- Network access uses the native `http` package; `package.blood` grants `http`/`schedule` `.Clock`, `http`/`tls` `.Fs`, and `http`/`tls.io` `.Fs`, `.Net`
- Responses are parsed with `std.json`; requests are JSON-RPC 2.0 POSTs with `Content-Type: application/json`
- Provider helpers fail with `http.ClientError`, `http.InvalidHeader`, `RpcError`, `std.json.Bad`, `InvalidHex` (and `AbiError` / `std.Malformed` in ERC-20 string helpers)
- Live tests use the public endpoint `https://ethereum-rpc.publicnode.com` and require network access

---

## Phase 4: Wallet & Key Management

### Tasks
1. **Keystore/JSON Wallet Support**
   - `fn encrypt_wallet(priv_key: []u8, password: str) -> Keystore`
   - `fn decrypt_wallet(keystore: Keystore, password: str) -> []u8`
   - Support `eth_accounts`, `personal_sign`, `sign_transaction`

2. **Mnemonic/IPv Phrase Support**
   - BIP-39 mnemonic phrase generation and validation
   - BIP-32 hierarchical deterministic (HD) wallet derivation
   - BIP-44 account path: `m / purpose' / coin_type' / account' / change / address_index`

3. **Wallet Container**
   - `struct Wallet { address: Address, private_key: PrivateKey }`
   - `fn wallet_from_mnemonic(mnemonic: str, path: str) -> Wallet`
   - `fn wallet_sign(tx: Transaction, wallet: Wallet) -> SignedTransaction`

4. **Deliverables**
   - `wallet/bip32.blood` with HD wallet derivation
   - `wallet/bip39.blood` with mnemonic support
   - `struct Wallet` with sign/verify methods
   - Test vectors against testnet/mainnet

### Technical Details
- `keccak256` for address derivation (available via `std.crypto.keccak256`)
- `secp256k1` point multiplication for child key derivation
- `ripemd160` for address hashing (Ethereum: keccak256 -> take last 20 bytes)
- Base58Check encoding for legacy addresses

---

## Phase 5: Transaction Builder

### Tasks
1. **Ethereum Transaction Format**
   - `struct Transaction { from: Address, to: Option<Address>, gas: u64, gas_price: u64, value: u256, data: Bytes, nonce: u64, max_fee_per_gas: u64, max_priority_fee_per_gas: u64 }`
   - EIP-1559 type: `type { chain_id: u64, type: u8, access_list: List[Address+Block] }`
   - EIP-2718: `TransactionType { ChainId, Nonce, MaxFeePerGas, MaxPriorityFeePerGas, Payload }`

2. **RLP Encoding**
   - Recursive Length Prefix for transaction signing
   - `fn rlp_encode(val: Any) -> [u8]`
   - Support for integers, bytes, lists, and maps

3. **Signature Format**
   - `struct Signature { r: u256, s: u256, v: u8 }`
   - `fn compact_signature(sig: Signature) -> [u8; 65]` (65-byte compact format)
   - `fn recover_signer(tx_hash: Hash, sig: Signature) -> Address`

4. **Transaction Signing Workflow**
   - `fn sign_eip155(tx: Transaction, chain_id: u64, priv_key: PrivateKey) -> SignedTransaction`
   - `fn calculate_signature_values(tx: Transaction, priv_key: PrivateKey) -> (v: u8, r: u256, s: u256)`

5. **Deliverables**
   - `tx/rlp.blood` with RLP encode/decode
   - `tx/types.blood` with Transaction and SignedTransaction structs
   - `tx/signing.blood` with full signing workflow
   - Pre-built transaction objects for common use cases

### Technical Details
- RLP is recursive: integers are big-endian without leading zeros (except 0 itself)
- Lists: `0xc0 + length` prefix byte, followed by encoded items
- Strings/bytes: `0x80 + length` prefix byte, followed by data
- Signature v value: `27 or 28` for mainnet, `35 or 36` for testnet (EIP-155)

---

## Phase 6: ABI Encoding/Decoding (Basic Read-Only Subset Done)

### Done so far (`rpc/abi.blood`)
- [x] Function selector: first 4 bytes of keccak-256 (`selector(signature)`)
- [x] Encode: `encode_u64`, `encode_u256`, `encode_address`, `encode_string`
- [x] Decode: `decode_u256`, `decode_u64`, `decode_string`, `decode_string_at` (dynamic offset/length)
- [x] Offline unit tests with known ABI outputs (`rpc/abi_tests.blood`)

### Remaining Tasks
1. **ABI Specification Support**
   - [ ] `abi.encode_packed(...)` - compact encoding
   - [ ] Full `abi.encode(...)` - arbitrary argument lists (32-byte aligned)

2. **Type Support**
   - [ ] `uint8`..`uint256`, `int8`..`int256` (signed types)
   - [ ] `address`, `bool`, `string`, `bytes` (full); `bytes` fixed/dynamic still missing
   - [ ] Static arrays, dynamic arrays, tuples

3. **Function Encoding**
   - [ ] `fn encode_function_call(abi: [String], name: str, args: []) -> Bytes`
   - [ ] `fn encode_event(abi: [String], name: str, args: []) -> Bytes`

4. **Deliverables**
   - [ ] `abi/encoder.blood` with full ABI encoding
   - [ ] `abi/decoder.blood` with full decoding
   - [x] Basic ABI module in `rpc/abi.blood` with selector + encode/decode helpers

### Technical Details
- `abi.encode(uint256(123))` = `000000000000000000000000000000000000000000000000000000000000007b` (padded to 32 bytes)
- `abi.encode_packed(uint256(1), uint256(2))` = `0000000000000000000000000000000000000000000000000000000000000003` (64 bytes total)
- Function selector: first 4 bytes of `keccak256("functionName(argTypes)")`

---

## Phase 7: Event Filtering & Subscriptions

### Tasks
1. **Filter Infrastructure**
   - `struct Filter { from_block: BlockNumber, to_block: BlockAddress, address: [Address], topics: [Hash] }`
   - `fn create_filter(filter: Filter) -> FilterId`
   - `fn get_filter_changes(filter_id: FilterId) -> [Transaction]`
   - `fn get_filter_logs(filter_id: FilterId) -> [Log]`

2. **Log Structure**
   - `struct Log { address: Address, topics: [Hash], data: Bytes, block_number: BlockNumber }`

3. **WebSocket Support** (future)
   - `eth_subscribe("newHeads")`
   - `eth_subscribe("newPendingTransactions")`
   - Real-time event handling

4. **Deliverables**
   - `filter/filter.blood` with filter management
   - `struct Log` with all fields
   - Polling mechanism for filter results

### Technical Details
- Topics: up to 4 per filter, each topic is 32-byte Hash
- `FilterId` is u64 returned from `eth_newFilter`
- Polling interval configurable (default 3s)
- Automatic filter cleanup after use

---

## Phase 8: Middleware & Utilities

### Tasks
1. **Provider Middleware** (like ethers)
   - `fn with_logger(provider: Provider, fn: ...) -> Provider`
   - `fn with_throttle(provider: Provider, rate: u64) -> Provider`
   - `fn with_retry(provider: Provider, max_retries: u64) -> Provider`
   - `fn with_signing_key(provider: Provider, key: PrivateKey) -> Provider`

2. **Common Utilities**
   - `fn format_units(value: u258, decimals: u8) -> str` (like ethers.formatEther)
   - `fn parse_units(str: str, decimals: u8) -> u256` (like ethers.parseEther)
   - `fn concat(a: [], b: []) -> []`
   - `fn slice(arr: [], start: u64, end: u64) -> []`

3. **Deliverables**
   - `utils/middleware.blood` with provider wrapping
   - `utils/format.blood` with unit/parse functions
   - Comprehensive utility library

### Technical Details
- Middleware wraps `json_rpc` call to add logging/throttling/retry
- `format_units(1e18, 18)` = `"1.0"`
- Use string-based math for decimal conversion (no float in Blood)

---

## Phase 9: Testing & Quality Assurance

### Tasks
1. **Test Coverage**
   - Unit tests for each function
   - Integration tests with public testnets (Goerli, Sepolia)
   - Property-based testing where possible
   - Fuzz testing for transaction signing

2. **Test Vectors**
   - Known-answer test cases for each RPC method
   - Test vectors from Ethereum Cat Herders
   - Vector parity with TypeScript viem/ethers.js

3. **CI/CD**
   - `blood check` on every commit
   - `blood test` with coverage report
   - GitHub Actions workflow
   - `blood profile` for performance diagnostics

4. **Deliverables**
   - `tests/` directory with comprehensive test suite
   - `blood bench` benchmarks for key operations
   - GitHub Actions CI config

---

## Phase 10: Polish & Packaging

### Tasks
1. **Documentation**
   - `README.md` with quickstart guide
   - `ROADMAP.md` (this file)
   - `USAGE.md` with code examples
   - API reference for all exported types/functions

2. **Package Configuration**
   - `package.blood` with proper dependencies
   - Version numbering (semver)
   - Publish to Blood package registry (if available)
   - License (MIT/APACHE-2.0)

3. **Example Projects**
   - `examples/wallet_connect.blood` - simple wallet app
   - `examples/token_transfer.blood` - ETH transfer
   - `examples/nft_mint.blood` - ERC-721 minting
   - `examples/subscribe_new_blocks.blood` - real-time listener

4. **Deliverables**
   - Full `triblood` package ready for `blood pkg add`
   - Example directory with working projects
   - Published documentation site

---

## Priority Matrix

| Priority | Area | Effort | Impact | Status |
|----------|------|--------|--------|--------|
| P0 | secp256k1 crypto (curve ops + address derivation) | High | High - foundation for signing | Done (signing pending) |
| P0 | JSON-RPC provider (read methods) | Medium | High - enables all Ethereum interaction | Read methods done; hardening pending |
| P1 | Transaction builder + RLP + signing | High | High - enables signed transactions | Not started |
| P1 | ABI encoding/decoding | Medium | Medium - needed for contract interaction | Basic subset done |
| P2 | HD wallet/mnemonic | Medium | Medium - user experience | Not started |
| P2 | Event filtering | Medium | Medium - real-time features | Not started |
| P3 | Middleware utilities | Low | Low - quality of life | Not started |
| P3 | Documentation & examples | Medium | Medium - adoption | In progress |

---

## Milestone Timeline

| Milestone | Target | Description |
|-----------|--------|-------------|
| M1 | 4 weeks | Phase 2 complete: secp256k1 crypto, address derivation |
| M2 | 8 weeks | Phase 3 complete: JSON-RPC provider with 5+ methods |
| M3 | 12 weeks | Phase 4+5 complete: Wallets, transaction building, signing |
| M4 | 16 weeks | Phase 6+7 complete: ABI, event filtering |
| M5 | 20 weeks | Phase 8+10 complete: Middleware, docs, packaging |
| M6 | 24 weeks | Full viem/ethers.js parity release |

*Current status: M1 partially reached (curve ops + address derivation done, signing pending); M2 partially reached (read-only RPC methods + live tests done, hardening and more methods pending).*

---

## Success Criteria

The project is complete when:

1. [ ] `blood new eth-app` creates a working project
2. [x] `blood run` connects to Ethereum mainnet and reads chain id / block number (demo queries the public RPC endpoint)
3. [ ] `blood run` can send an ETH transaction (signed with private key)
4. [x] Can read balance of any address (`rpc/provider.blood` `get_balance`, live test)
5. [ ] Can decode arbitrary contract ABI interactions (basic uint/address/string decoding done; full ABI pending)
6. [ ] `blood test` passes a large expanded suite (currently 29 offline unit test blocks + live mainnet tests)
7. [ ] Package publishes to Blood registry
8. [ ] Documentation has 10+ code examples
9. [ ] Performance: block number query < 500ms (unmeasured)
10. [ ] Code parity with ethers.js / viem for core functions

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Blood lacks some features (floats, some libs) | Use fixed-point math, FFI for C libraries |
| Performance concerns with interpreted language | Optimize critical paths, consider WASM backend |
| secp256k1 implementation correctness | Extensive known-answer test vectors (currently pure Blood; FFI to libsecp256k1 remains an option); not yet audited |
| JSON parsing performance | Manual parsing for known structures, optimize later |
| Fragmented attention across 10 phases | Focus on P0 items first, iterative release schedule |

---

## Getting Started (for contributors)

```bash
# Clone and set up
git clone https://github.com/Danijel-Enoch/triblood.git
cd triblood
export PATH="$HOME/.blood/bin:$PATH"

# Run existing checks and tests
blood check       # Type check (toolchain v0.0.25)
blood test        # Full suite: offline unit tests + live mainnet tests (network required)
blood run         # Run the demo in main.blood (hits the public RPC endpoint, needs http service)

# Add new features following roadmap phases
# 1. ECDSA signing/recovery in Phase 2 (crypto/u256.blood, crypto/secp256k1.blood)
# 2. More RPC methods, timeouts/retries in Phase 3 (rpc/provider.blood)
# 3. Transaction types, RLP and signing in Phase 4-5
# 4. Full ABI support in Phase 6 (rpc/abi.blood)
```

---

*Last updated: December 2026*
*Target: Full viem/ethers.js parity in Blood language*

---

## Still open

Everything above that is not yet implemented, in one list.

### Provider and transport
- [ ] Timeouts, retries with backoff and connection reuse
- [ ] Batch requests, and a request id that is not always 1
- [ ] WebSocket subscriptions (`eth_subscribe`: new heads, logs, pending transactions)
- [ ] `eth_getTransactionByHash` and block bodies with their transactions
- [ ] Block tag arguments on every read, not just `latest`

### Transactions
- [ ] Type-1 (EIP-2930) access lists and type-3 (EIP-4844) blobs
- [ ] Parsing a raw signed transaction back into its fields
- [ ] Contract deployment helpers, including CREATE2 address computation
- [ ] Replacement and cancellation (same nonce, higher fee)
- [ ] A broadcast path exercised on a testnet with a funded key

### ABI and contracts
- [ ] The JSON ABI format, alongside human-readable signatures
- [ ] Decoding revert reasons and custom errors from a failed call
- [ ] Event filters with indexed arguments and `null` topic slots
- [ ] Multicall-style batching

### Names and accounts
- [ ] ENS resolution and reverse lookup
- [ ] Keystore (Web3 Secret Storage) import and export
- [ ] Non-English BIP-39 wordlists, and NFKD normalisation of passphrases

### Hardening
- [ ] Constant-time scalar arithmetic, and an audit of the field code
- [ ] Property tests for the ABI coder against a reference implementation
- [ ] Fuzzing the RLP and ABI decoders
