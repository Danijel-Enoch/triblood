# triblood

A Blood-language Ethereum library, inspired by `viem` and `ethers.js`. Pure-Blood secp256k1 cryptography, hex/ABI helpers, a JSON-RPC provider over the native `http` package, and ERC-20 read helpers.

## What is this?

`triblood` is a Blood package (toolchain v0.0.25) that implements Ethereum/Web3 building blocks in Blood itself:

- **Pure-Blood 256-bit field arithmetic** over the secp256k1 prime field (no FFI).
- **Pure-Blood secp256k1 curve operations** and Ethereum address derivation from private keys.
- **Hex and ABI encoding/decoding** helpers.
- **JSON-RPC 2.0 provider** using the native `http` package (no `curl`/`Process` calls), with capability grants declared in `package.blood`.
- **ERC-20 read helpers** built on `eth_call`.

## Features

- **Crypto (`triblood.crypto`)** — `crypto/u256.blood`: 256-bit unsigned integers as 4 little-endian `u64` limbs (add/sub with carry/borrow, wide multiply, reduction modulo P, modular add/sub/mul/pow/inv, big-endian byte conversion). `crypto/secp256k1.blood`: Jacobian point arithmetic, `scalar_mul`, `to_affine`, `is_on_curve`, `public_key_bytes`, `address_from_public_key`, `address_from_private` (keccak-256 via `std.crypto.keccak256`).
- **Hex (`triblood.rpc`)** — `rpc/hex.blood`: parse/format u64, u256, bytes and 20-byte addresses; optional `0x`/`0X` prefix, both hex cases; minimal quantity encoding via `u256_to_hex`.
- **ABI (`triblood.rpc`)** — `rpc/abi.blood`: `selector` (first 4 bytes of keccak-256), encode u64/u256/address/string, decode u256/u64/string.
- **Provider (`triblood.rpc`)** — `rpc/provider.blood`: generic `request(url, method, params_json)` plus typed helpers `block_number`, `chain_id`, `gas_price`, `get_balance`, `get_transaction_count`, and `call` (`eth_call` returning raw ABI bytes). Errors surface as `RpcError`.
- **ERC-20 (`triblood.contracts`)** — `contracts/erc20.blood`: live read helpers `symbol`, `name`, `decimals`, `total_supply`, `balance_of`.
- **Tests** — offline unit tests for crypto, hex and ABI, plus live mainnet integration tests for the provider and ERC-20 helpers.

## Installation

1. Install the Blood toolchain (v0.0.25):

   ```bash
   curl -fsSL https://blood-lang.org/install.sh | sh
   export PATH="$HOME/.blood/bin:$PATH"
   ```

   See [INSTALL.md](INSTALL.md) for toolchain path notes and alternative install options.

2. Clone this repo (branch `main`):

   ```bash
   git clone https://github.com/Danijel-Enoch/triblood.git
   cd triblood
   ```

The only dependency is Blood's `http` package from the std packages, locked in `package.lock` together with its transitive dependencies (`html`, `schedule`, `tls`, `tls.io`).

## Usage

```bash
blood check   # Type check the package
blood test    # Run the full suite (unit tests + live mainnet tests)
blood run     # Run the demo in main.blood
```

> **Network note:** `blood test` includes live mainnet tests (test names beginning with `"live "`), and `blood run` hits the public RPC endpoint `https://ethereum-rpc.publicnode.com`. Both require network access. The demo needs the `http.Client` service (provide `http.Client.Host`), which is what the live tests do.

Offline unit tests cover `crypto/u256_tests.blood`, `crypto/secp256k1_tests.blood`, `rpc/hex_tests.blood`, `rpc/abi_tests.blood` and `rpc/provider_tests.blood` (37 offline test blocks). Live integration tests live in `rpc/live_tests.blood` and `contracts/erc20_live_tests.blood`.

## Library usage

```blood
namespace myproject

fn main() needs { std.sys.Stdio } fails {
    std.sys.IoError,
    http.ClientError,
    http.InvalidHeader,
    triblood.rpc.RpcError,
    std.json.Bad,
    triblood.rpc.InvalidHex,
    triblood.rpc.AbiError,
    std.Malformed,
    triblood.crypto.InvalidPrivateKey,
} {
    // Private key 1 is 31 zero bytes followed by 1.
    let key: [u8; 32] = [0u8; 32]
    key[31] = 1u8
    let addr: [u8; 20] = triblood.crypto.address_from_private(key)?
    std.sys.Stdio.write_out("address: ${triblood.rpc.to_hex_prefixed(addr)}\n")?

    let url: str = "https://ethereum-rpc.publicnode.com"
    provide { http.Client.Host } {
        let usdc: [u8; 20] = [
            0xa0u8, 0xb8u8, 0x69u8, 0x91u8, 0xc6u8, 0x21u8, 0x8bu8, 0x36u8, 0xc1u8, 0xd1u8,
            0x9du8, 0x4au8, 0x2eu8, 0x9eu8, 0xb0u8, 0xceu8, 0x36u8, 0x06u8, 0xebu8, 0x48u8,
        ]
        let sym: str = triblood.contracts.symbol(url, usdc)?
        let dec: u8 = triblood.contracts.decimals(url, usdc)?
        std.sys.Stdio.write_out("USDC: symbol=${sym} decimals=${dec}\n")?
    }
}
```

## Package structure

```
triblood/
├── main.blood                 # Demo entry point (derives a key's address, queries mainnet)
├── package.blood              # Package config, http dep and capability grants
├── package.lock               # Locked deps: http, html, schedule, tls, tls.io
├── crypto/
│   ├── u256.blood             # 256-bit field arithmetic modulo P
│   ├── secp256k1.blood        # Curve ops + address derivation
│   ├── u256_tests.blood       # Offline unit tests
│   └── secp256k1_tests.blood  # Offline unit tests (vectors, n·G = infinity)
├── rpc/
│   ├── hex.blood              # Hex parsing/formatting
│   ├── abi.blood              # ABI selector, encode/decode
│   ├── provider.blood         # JSON-RPC 2.0 provider over http
│   ├── hex_tests.blood        # Offline unit tests
│   ├── abi_tests.blood        # Offline unit tests
│   ├── provider_tests.blood   # Offline JSON-RPC envelope tests
│   └── live_tests.blood       # Live mainnet integration tests
├── contracts/
│   ├── erc20.blood            # ERC-20 read helpers
│   └── erc20_live_tests.blood # Live mainnet integration tests
├── ROADMAP.md
├── INSTALL.md
├── AGENTS.md
└── README.md
```

## Current limitations

- **No transaction signing or writes.** ECDSA signing, signature recovery and sending transactions are not implemented yet; the library is read-only.
- **Read-only RPC + ERC-20 reads.** `provider.blood` only exposes read methods (`eth_blockNumber`, `eth_chainId`, `eth_gasPrice`, `eth_getBalance`, `eth_getTransactionCount`, `eth_call`), plus generic `request`. No pooling, timeouts or retries yet.
- **Not constant-time / not audited.** The pure-Blood u256 and secp256k1 code avoids overflow traps with wrapping ops but is not hardened against timing side channels and has not been audited; do not use it for production key handling.
- **Public RPC endpoint.** Live tests and the demo use `https://ethereum-rpc.publicnode.com`, a public endpoint with rate limits and no availability guarantee.

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the full phase plan.

## License

MIT - feel free to use, modify, and distribute.
