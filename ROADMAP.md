# triblood Roadmap

A detailed plan for implementing a full viem/ethers.js rewrite in Blood language.

## Phase 1: Core Infrastructure ✅ (Current State)

### Completed
- [x] Package scaffolding with `blood new triblood`
- [x] Basic types: `Address { raw: [u8; 20] }`, `BlockNumber { raw: u64 }`, `Hash { raw: [u8; 32] }`
- [x] `main()` function with `std.sys.Stdio` effects
- [x] Test framework with `blood test`
- [x] `blood run` output: `0x19500000`
- [x] JSON-RPC function scaffolding: `json_rpc()`, `params_to_json()`, `escape_json_string()`
- [x] Hex utilities: `u64_from_hex()`, `hex_char_to_val()`, `strip_0x()`, `string_of_u64()`
- [x] `INSTALL.md` and `README.md` documentation
- [x] GitHub repository: `Danijel-Enoch/triblood`

### Remaining
- [x] Basic type-checked package structure
- [x] Blood syntax mastery (effects `needs`/`fails`, `test` blocks, struct patterns)

---

## Phase 2: secp256k1 Cryptography

### Tasks
1. **Implement secp256k1 elliptic curve operations**
   - Point addition and scalar multiplication
   - Private key to public key derivation
   - Public key to Ethereum address derivation (keccak-256 of last 20 bytes)

2. **Integration**
   - Add C FFI for libsecp256k1 or pure-Blood implementation
   - Create `fn private_key_to_address(priv_key: []u8) -> Address`
   - Create `fn sign_transaction(priv_key: []u8, tx: Transaction) -> Signature`
   - Create `fn recover_signature(msg: Hash, sig: Signature) -> Address`

2. **Deliverables**
   - `crypto/secp256k1.blood` with all curve operations
   - `fn derive_address(priv_key: PrivateKey) -> Address`
   - `fn verify_signature(msg: Hash, sig: Signature, addr: Address) -> bool`
   - Unit tests for all crypto operations

### Technical Details
- Blood supports `extern C` for C library integration
- Alternatively, implement modular arithmetic in Blood (slow but pure)
- Use `bind.Pack` for binary serialization
- `keccak256` function needed (Ethereum hash, not standard SHA3)

---

## Phase 3: JSON-RPC HTTP Provider

### Tasks
1. **HTTP Client Implementation**
   - Replace `std.sys.Process.run` with proper HTTP client
   - Support connection pooling (keep-alive)
   - Handle timeouts and retries
   - Support multiple providers (Infura, Alchemy, QuickNode)

2. **JSON-RPC Methods** (JSON-RPC 2.0 over HTTPS)
   - `eth_blockNumber` ✅ (stubbed)
   - `eth_getBalance` ✅ (stubbed)
   - `eth_getBlockByNumber` - block data by number or "latest"/"pending"/"finalized"
   - `eth_getTransactionByHash` - get transaction data
   - `eth_getTransactionCount` - get nonce for address
   - `eth_call` - simulate transaction execution
   - `eth_sendTransaction` - broadcast signed tx
   - `eth_estimateGas` - estimate gas limit
   - `eth_gasPrice` - current gas price
   - `eth_getLogs` - get past events
   - `eth_getTransactionReceipt` - get tx receipt

3. **Provider Architecture**
   - `struct Provider { url: str, session: HttpSession }`
   - `fn new_provider(url: str, api_key: str) -> Provider`
   - `fn provider_request(method: str, params: []) -> Result<Json, Error>`
   - Error mapping (RPC errors to Blood `fails`)

4. **Deliverables**
   - `net/provider.blood` with HTTP client and JSON-RPC methods
   - Working Infura/Alchemy integration tests
   - Automatic retry on network errors (exponential backoff)
   - JSON-RPC error code handling

### Technical Details
- Use `std.os.Libc` for socket operations or external `curl` binary
- Parse JSON responses with `std.json` or manual parsing
- Handle Content-Type: application/json headers
- Support both POST (most methods) and GET (eth_blockNumber variant)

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
- `keccak256` for address derivation (already have hash type)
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

## Phase 6: ABI Encoding/Decoding

### Tasks
1. **ABI Specification Support**
   - `abi.encode_packed(...)` - compact encoding
   - `abi.encode(...)` - padded encoding (32-byte aligned)
   - Function selector: `keccak256(function_signature)[:4]`

2. **Type Support**
   - `uint8`..`uint256`, `int8`..`int256`
   - `address`, `bool`, `string`, `bytes`
   - Static arrays, dynamic arrays, tuples

3. **Function Encoding**
   - `fn encode_function_call(abi: [String], name: str, args: []) -> Bytes`
   - `fn encode_event(abi: [String], name: str, args: []) -> Bytes`

4. **Deliverables**
   - `abi/encoder.blood` with full ABI encoding
   - `abi/decoder.blood` with basic decoding
   - `fn function_selector(abi: [String], name: str) -> Hash`
   - Test cases with known ABI outputs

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

| Priority | Area | Effort | Impact |
|----------|------|--------|--------|
| P0 | JSON-RPC provider (basic methods) | Medium | High - enables all Ethereum interaction |
| P0 | secp256k1 crypto | High | High - foundation for signing |
| P1 | Transaction builder + RLP | High | High - enables signed transactions |
| P1 | ABI encoding/decoding | Medium | Medium - needed for contract interaction |
| P2 | HD wallet/mnemonic | Medium | Medium - user experience |
| P2 | Event filtering | Medium | Medium - real-time features |
| P3 | Middleware utilities | Low | Low - quality of life |
| P3 | Documentation & examples | Medium | Medium - adoption |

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

---

## Success Criteria

The project is complete when:

1. ✅ `blood new eth-app` creates a working project
2. ✅ `blood run` shows "Connected to Ethereum mainnet"
3. ✅ `blood run` can send ETH transaction (signed with private key)
4. ✅ `blood run` can read balance of any address
5. ✅ `blood run` can decode contract ABI interactions
6. ✅ `blood test` passes 100+ tests
7. ✅ Package publishes to Blood registry
8. ✅ Documentation has 10+ code examples
9. ✅ Performance: block number query < 500ms
10. ✅ Code parity with ethers.js viem for core functions

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Blood lacks some features (floats, some libs) | Use fixed-point math, FFI for C libraries |
| Performance concerns with interpreted language | Optimize critical paths, consider WASM backend |
| secp256k1 implementation correctness | Use battle-tested libsecp256k1 via FFI, extensive test vectors |
| JSON parsing performance | Manual parsing for known structures, optimize later |
| Fragmented attention across 10 phases | Focus on P0 items first, iterative release schedule |

---

## Getting Started (for contributors)

```bash
# Clone and set up
git clone https://github.com/Danijel-Enoch/triblood.git
cd triblood
export PATH="$HOME/.blood/bin:$PATH"

# Run existing tests
blood check       # Type check
blood test        # Run tests
blood run         # Run main

# Development workflow
blood watch       # Watch for changes (if supported)
blood profile     # Performance profiling
blood bench       # Micro-benchmarks

# Add new features following roadmap phases
# 1. Add crypto in Phase 2
# 2. Add RPC methods in Phase 3
# 3. Add transaction types in Phase 4-5
```

---

*Last updated: December 2026*
*Target: Full viem/ethers.js parity in Blood language*