<p align="center">
  <a href="https://danijel-enoch.github.io/triblood/"><img src="docs/logo.svg" alt="triblood" width="112" height="112"></a>
</p>

<h1 align="center">triblood</h1>

<p align="center">
  Ethereum and Solana in <a href="https://blood-lang.org">Blood</a>, inspired by <code>viem</code> and <code>ethers.js</code>.<br>
  <a href="https://danijel-enoch.github.io/triblood/"><b>Project page</b></a>
</p>

## What is this?

A Blood workspace (toolchain 0.0.26) implementing Ethereum and Solana building
blocks in Blood itself: pure-Blood secp256k1 and 256-bit field arithmetic, hex,
ABI and RLP codecs, EIP-155 transaction signing, Base58, Ed25519 keys and
signatures, and JSON-RPC providers for both chains over the native `http`
package.

## Packages

| Package | Namespace | What it holds |
| --- | --- | --- |
| [`packages/triblood`](packages/triblood) | `triblood.crypto`, `triblood.rpc`, `triblood.tx`, `triblood.contracts` | Ethereum: secp256k1, u256, hex, ABI, RLP, signing, JSON-RPC provider, ERC-20 reads |
| [`packages/solana`](packages/solana) | `triblood.solana` | Solana: Ed25519 keys, JSON-RPC reads, SPL Token reads |
| [`packages/base58`](packages/base58) | `base58` | Bitcoin-alphabet Base58. No capabilities, no dependencies |

Each is a workspace member with its own `package.blood`; `workspace.blood` at the
root groups them and pins the toolchain.

## Features

### Ethereum (`packages/triblood`)

- **Crypto** — `crypto/u256.blood`: 256-bit unsigned integers as 4 little-endian `u64` limbs (add/sub with carry/borrow, wide multiply, reduction modulo P, modular add/sub/mul/pow/inv, big-endian byte conversion). `crypto/secp256k1.blood`: Jacobian point arithmetic, `scalar_mul`, `to_affine`, `is_on_curve`, `public_key_bytes`, `address_from_public_key`, `address_from_private` (keccak-256 via `std.crypto.keccak256`). `crypto/signing.blood`: RFC 6979 deterministic nonces, `sign_digest`, `sign_message`, `verify_digest`.
- **Hex** — `rpc/hex.blood`: parse/format u64, u256, bytes and 20-byte addresses; optional `0x`/`0X` prefix, both hex cases; minimal quantity encoding via `u256_to_hex`.
- **ABI** — `rpc/abi.blood`: `selector` (first 4 bytes of keccak-256), encode u64/u256/address/string, decode u256/u64/string.
- **RLP and transactions** — `tx/rlp.blood` encoders and decoders, `tx/types.blood` `Transaction`, `tx/signing.blood` `signing_hash` and `sign_transaction` (EIP-155).
- **Provider** — `rpc/provider.blood`: generic `request(url, method, params_json)` plus `block_number`, `chain_id`, `gas_price`, `get_balance`, `get_transaction_count`, and `call` (`eth_call` returning raw ABI bytes). Errors surface as `RpcError`.
- **ERC-20** — `contracts/erc20.blood`: live read helpers `symbol`, `name`, `decimals`, `total_supply`, `balance_of`.

### Solana (`packages/solana`)

- **Keys** — Ed25519 over the swappable `crypto.Crypto` service: `address_from_seed`, `address_from_keypair`, `sign_message`, `verify_message`. Secret seeds stay in a linear `SecretKey` and are wiped on every path.
- **Reads** — `get_slot`, `get_block_height`, `get_balance`, `get_latest_blockhash`, `get_account_info`, `get_minimum_balance_for_rent_exemption`, `get_version`, plus generic `request`.
- **SPL Token** — `get_token_supply`, `get_token_account_balance`, `get_token_balance_by_owner`.
- **Safety** — every caller-supplied address is decoded as a 32-byte Base58 key before it reaches the request body, and method names are restricted to `[A-Za-z0-9_.-]`.

### Base58 (`packages/base58`)

`encode`, `decode`, and the length-checked `decode_32` / `decode_64` for public
keys, blockhashes and signatures.

### Tests

Offline unit tests for crypto, hex, ABI, RLP, signing and Base58, plus live
mainnet integration tests for both providers, ERC-20 and SPL Token. 84 test
blocks at the last run.

## Installation

1. Install the Blood toolchain:

   ```bash
   curl -fsSL https://blood-lang.org/install.sh | sh
   export PATH="$HOME/.blood/bin:$PATH"
   ```

   The workspace pins toolchain 0.0.26. See [INSTALL.md](INSTALL.md) for
   alternatives and path notes.

2. Clone this repo (branch `main`):

   ```bash
   git clone https://github.com/Danijel-Enoch/triblood.git
   cd triblood
   ```

The only external dependencies are Blood's own `http` and `crypto` packages,
locked in `package.lock` together with `http`'s transitive dependencies (`html`,
`schedule`, `tls`, `tls.io`).

## Usage

```bash
blood check                  # type check every member
blood test                   # unit tests + live mainnet tests
blood lint                   # style and effect lints
blood run triblood.main      # Ethereum demo
blood run triblood.solana.main   # Solana demo
```

Narrow any of them to one member: `blood test base58`, `blood check triblood.solana`.

> **Network note:** `blood test` includes live mainnet tests (`live_tests.blood`
> and `erc20_live_tests.blood`), and both demos hit public endpoints:
> `https://ethereum-rpc.publicnode.com`, `https://solana-rpc.publicnode.com` and,
> for token reads, `https://api.mainnet-beta.solana.com`. All require network
> access and the `http.Client` service (`provide { http.Client.Host }`).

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
        let usdc: [u8; 20] = triblood.rpc.parse_address("0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48")?
        let sym: str = triblood.contracts.symbol(url, usdc)?
        let dec: u8 = triblood.contracts.decimals(url, usdc)?
        std.sys.Stdio.write_out("USDC: symbol=${sym} decimals=${dec}\n")?
    }
}
```

On Solana:

```blood
let seed: [u8; 32] = [0u8; 32]
seed[31] = 1u8
provide { crypto.Unaudited } {
    let address: str = triblood.solana.address_from_seed(seed)?
    provide { http.Client.Host } {
        let lamports: u64 = triblood.solana.get_balance("https://solana-rpc.publicnode.com", address)?
    }
}
```

## Workspace structure

```
triblood/
├── workspace.blood               # Members and toolchain pin
├── package.lock                  # Locked deps: http, crypto, html, schedule, tls, tls.io
├── packages/
│   ├── triblood/                 # Ethereum
│   │   ├── package.blood
│   │   ├── main.blood            # Demo: derive an address, query mainnet
│   │   ├── crypto/               # u256, secp256k1, scalar, ECDSA signing (+ tests)
│   │   ├── rpc/                  # hex, abi, provider (+ tests, live tests)
│   │   ├── tx/                   # rlp, types, EIP-155 signing (+ tests)
│   │   └── contracts/            # erc20 (+ live tests)
│   ├── solana/                   # Solana
│   │   ├── package.blood
│   │   ├── main.blood            # Demo: derive an address, read mainnet
│   │   ├── keypair.blood         # Ed25519 keys and signatures (+ tests)
│   │   ├── provider.blood        # JSON-RPC reads (+ tests, live tests)
│   │   └── spl_token.blood       # SPL Token reads
│   └── base58/                   # Base58 (+ tests)
├── docs/                         # Project page published with GitHub Pages
├── ROADMAP.md                    # Ethereum roadmap
├── ROADMAP_SOLANA.md             # Solana roadmap
├── INSTALL.md
└── AGENTS.md
```

## Current limitations

- **Ethereum writes are unfinished.** ECDSA signing and EIP-155 transaction signing exist (`crypto/signing.blood`, `tx/signing.blood`), but nothing broadcasts them: there is no `eth_sendRawTransaction`, gas estimation or receipt polling yet.
- **Solana is read-only.** Keys, signatures and reads work; transaction building and sending do not exist yet. See [ROADMAP_SOLANA.md](ROADMAP_SOLANA.md).
- **Read-only RPC.** Both providers expose read methods plus a generic `request`. No pooling, timeouts or retries yet.
- **Not constant-time, not audited.** The pure-Blood u256 and secp256k1 code avoids overflow traps with wrapping ops but is not hardened against timing side channels. Blood's own cryptography, including `crypto.Unaudited` behind the Ed25519 helpers, is early pre-alpha and unaudited. Do not use any of it for production key handling.
- **Public RPC endpoints.** Live tests and the demos use public endpoints with rate limits and no availability guarantee. `https://solana-rpc.publicnode.com` refuses indexed (token) requests.

## Roadmap

[ROADMAP.md](ROADMAP.md) for Ethereum, [ROADMAP_SOLANA.md](ROADMAP_SOLANA.md) for Solana.

## License

MIT - feel free to use, modify, and distribute.
