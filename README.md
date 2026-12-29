<p align="center">
  <a href="https://danijel-enoch.github.io/triblood/"><img src="docs/logo.svg" alt="triblood" width="112" height="112"></a>
</p>

<h1 align="center">triblood</h1>

<p align="center">
  Ethereum and Solana in <a href="https://blood-lang.org">Blood</a>: an <code>ethers.js</code>-shaped library, and a WebAssembly build for wallet extensions.<br>
  <a href="https://danijel-enoch.github.io/triblood/"><b>Project page</b></a>
</p>

## What is this?

A Blood workspace (toolchain 0.0.26) that implements Ethereum and Solana in
Blood itself: secp256k1 and Ed25519, 256-bit arithmetic, hex, ABI, RLP and
Base58 codecs, EIP-155 and EIP-1559 transactions, EIP-191 and EIP-712 signing,
BIP-39 and BIP-44 wallets, and JSON-RPC providers for both chains.

Everything that signs or encodes is checked byte-for-byte against **ethers v6**,
and the signing half also builds to a self-contained **WebAssembly module** a
browser wallet extension can import.

```blood
let wallet: triblood.wallet.Wallet = triblood.wallet.Wallet.from_phrase(phrase, 0u64)?
defer wallet.wipe()

provide { http.Client.Host } {
    let balance: uint.U256 = triblood.rpc.get_balance(url, wallet.address())?
    std.sys.Stdio.write_out("${triblood.utils.format_ether(balance)?} ETH\n")?

    let hash: [u8; 32] = triblood.contracts.transfer(
        wallet, url, usdc, recipient, triblood.utils.parse_units("25", 6u8)?,
    )?
}
```

## Packages

| Package | Namespace | What it holds |
| --- | --- | --- |
| [`packages/triblood`](packages/triblood) | `triblood.*` | Ethereum: crypto, utils, ABI, RLP, transactions, provider, wallet, contracts |
| [`packages/solana`](packages/solana) | `triblood.solana` | Solana: Ed25519 keys, JSON-RPC reads, SPL Token reads |
| [`packages/base58`](packages/base58) | `base58` | Bitcoin-alphabet Base58. No capabilities, no dependencies |
| [`packages/wasm`](packages/wasm) | `triblood.wasm` | C-ABI exports and a JavaScript wrapper for a wallet extension |
| [`packages/demo`](packages/demo) | `triblood.demo` | The runnable Ethereum demo |

`workspace.blood` at the root groups them and pins the toolchain.

## Ethereum, next to ethers

| ethers v6 | triblood |
| --- | --- |
| `new Wallet(key)` | `Wallet.from_private_key(key)`, `Wallet.from_hex`, `Wallet.create()` |
| `Wallet.fromPhrase(phrase)` | `Wallet.from_phrase(phrase, index)`, `Wallet.from_mnemonic(phrase, passphrase, path)` |
| `Mnemonic.fromEntropy` | `mnemonic_from_entropy`, `mnemonic_to_entropy`, `mnemonic_to_seed`, `mnemonic_create` |
| `HDNodeWallet` | `hd_master`, `HdNode.derive_path`, `ethereum_path` |
| `wallet.signMessage` | `Wallet.sign_message` (EIP-191) |
| `verifyMessage` | `crypto.recover_message_address`, `crypto.verify_message` |
| `wallet.signTypedData` | `Wallet.sign_typed_data`, `abi.typed_data_digest` (EIP-712) |
| `wallet.signTransaction` | `Wallet.sign_transaction`, `tx.sign_transaction` (legacy and EIP-1559) |
| `wallet.sendTransaction` | `Wallet.send`, `Wallet.send_ether`, `wait_for_receipt` |
| `JsonRpcProvider` | `rpc.*`: block number, chain id, balances, nonces, code, storage, call, estimate, logs, receipts, fee data, send raw |
| `new Contract(...)` | `contracts.read`, `contracts.read_as`, `contracts.write`, `contracts.estimate` |
| `AbiCoder`, `Interface` | `abi.encode`, `abi.decode`, `abi.encode_call`, `abi.selector`, `abi.event_topic` |
| `getAddress`, `isAddress` | `utils.get_address`, `utils.to_checksum`, `utils.is_address` (EIP-55) |
| `parseEther`, `formatUnits` | `utils.parse_ether`, `utils.parse_units`, `utils.format_ether`, `utils.format_units`, gwei variants |
| `keccak256`, `id` | `std.crypto.keccak256`, `abi.event_topic` |
| `Transaction.hash` | `tx.transaction_hash` |

Amounts are `uint.U256` from Blood's `uint` package: real 256-bit integers, so
a `MaxUint256` approval survives a round trip.

### Not there yet

ENS, type-1 access lists and type-3 blobs, WebSocket subscriptions, contract
deployment helpers, and the JSON ABI format (triblood takes human-readable
signatures such as `"transfer(address,uint256)"`).

## Solana

Ed25519 keys over the swappable `crypto.Crypto` service (`address_from_seed`,
`address_from_keypair`, `sign_message`, `verify_message`), JSON-RPC reads
(`get_slot`, `get_balance`, `get_latest_blockhash`, `get_account_info`,
`get_minimum_balance_for_rent_exemption`, `get_version`) and SPL Token reads.
Read-only so far: see [ROADMAP_SOLANA.md](ROADMAP_SOLANA.md).

## Wallet extensions

[`packages/wasm`](packages/wasm) builds the signing and encoding half to a
WebAssembly module that imports nothing and needs no capabilities, with a
JavaScript wrapper:

```sh
blood build triblood.wasm --target wasm32-unknown-unknown --emit cdylib -o triblood.wasm
```

```js
import { Triblood } from './packages/wasm/js/triblood.mjs'

const tb = await Triblood.load(fetch(chrome.runtime.getURL('triblood.wasm')))
const phrase = tb.createMnemonic(12)
const { address, privateKey } = tb.accountFromPhrase(phrase, 0)
const raw = tb.signTransaction(privateKey, { chainId: 1, nonce: 0, to, value: 0n,
  gasLimit: 100000, maxFeePerGas: 50000000000n, maxPriorityFeePerGas: 1000000000n,
  data: tb.encodeCall('transfer(address,uint256)', [recipient, 1000000n]) })
```

The extension keeps its own transport and UI; the module only signs and
encodes. [`packages/wasm/js/test.mjs`](packages/wasm/js/test.mjs) runs 29 checks
of that module beside ethers v6.

## Installation

```bash
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"

git clone https://github.com/Danijel-Enoch/triblood.git
cd triblood
```

The workspace pins toolchain 0.0.26. See [INSTALL.md](INSTALL.md) for
alternatives, and for depending on triblood from your own package.

External dependencies are Blood's own `http`, `uint` and `crypto` packages,
locked in `package.lock` with `http`'s transitive dependencies.

## Usage

```bash
blood check                      # type check every member
blood test                       # unit tests + live mainnet tests
blood lint                       # style and effect lints
blood run triblood.demo.main     # Ethereum demo
blood run triblood.solana.main   # Solana demo
```

Narrow any of them to one member: `blood test base58`, `blood check triblood.solana`.

`blood run triblood.demo.main` derives an account, signs and recovers a
message, reads mainnet, reads USDC through the contract layer, and signs a
token transfer without broadcasting it:

```
wallet: 0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf
signature: 0x354908c96f41d48ce7dfd52a7befccd1e9ec675d68c8ca07e0dd0f682d698b32…
recovered: 0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf
chain 1, block 26735441
balance of 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045: 5.993277369643463469 ETH
fees: max 0.132642134 gwei, priority 0.00000002 gwei
USDC: 46670792516.143342 total supply
USDC balance: 55.400364
signed transfer: 0x6d05d96bebf04e2397981483a200992340f0b9503b2adb237d329a21a011bc32 (177 bytes, not broadcast)
```

> **Network note:** `blood test` includes live mainnet tests, and both demos hit
> public endpoints: `https://ethereum-rpc.publicnode.com`,
> `https://solana-rpc.publicnode.com` and, for Solana token reads,
> `https://api.mainnet-beta.solana.com`.

### Writes, against a local node

[`packages/demo/anvil.blood`](packages/demo/anvil.blood) runs the whole write
path: send ether, wait for the receipt, transfer and approve a real ERC-20, and
decode the `Transfer` log out of the receipt. Start a forked node, fund the test
account with USDC, then run it:

```bash
anvil --fork-url https://ethereum-rpc.publicnode.com --port 8545

SLOT=$(cast index address 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 9)
cast rpc anvil_setStorageAt 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 "$SLOT" \
    0x000000000000000000000000000000000000000000000000000000003b9aca00 \
    --rpc-url http://127.0.0.1:8545

blood run triblood.demo.anvil.main
```

```
wallet: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
chain 1, block 26735553
sent 1.5 ETH: 0xd4f53d5ce8b110ebe0e25fc6ebfbe3b14fb58602bfa2062c57bffd8ff0b037fb
  status 1, gas 21000, block 26735554
  recipient: 5.732916615546989297 -> 7.232916615546989297 ETH
USDC balance: 975.0
transferred 25 USDC: 0x270d17422dd2c898a7fa3296fd15dfb1cc3153fd0366004442dbcdde3b9c7fee
  status 1, gas 45160, logs 1
  Transfer 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 -> 0x1234567890AbcdEF1234567890aBcdef12345678: 25.0 USDC
  sender now 950.0, recipient 353.3
approved: status 1, allowance 25.0 USDC
```

A local node speaks cleartext HTTP on a private address, and Blood's HTTP
client refuses both by default. Configure the reactor layer instead of
`http.Client.Host`:

```blood
let config: http.ClientReactorConfig = http.ClientReactorConfig.default()
    .with_allow_http(true)
    .with_allow_private_ips(true)
provide { std.sys.Host, std.tasks.PoolTasks, http.DnsLookup } {
provide { http.Client.Reactor(config) } {
    // ...
}
}
```

## Tests

128 test blocks. The signing and encoding ones pin expected values produced
with ethers v6 and the official BIP-39, EIP-55, EIP-155, EIP-712 and RFC 8032
vectors; the live ones read Ethereum and Solana mainnet.

## Workspace structure

```
triblood/
├── workspace.blood               # Members and toolchain pin
├── package.lock                  # Locked deps: http, uint, crypto, html, schedule, tls, tls.io
├── packages/
│   ├── triblood/                 # Ethereum
│   │   ├── crypto/               # u256 field, secp256k1, ECDSA, RFC 6979, recovery, EIP-191
│   │   ├── utils/                # EIP-55 addresses, unit parsing and formatting
│   │   ├── abi/                  # Types, signature parser, coder, EIP-712
│   │   ├── tx/                   # RLP, legacy and EIP-1559 transactions
│   │   ├── rpc/                  # Hex, JSON-RPC provider, blocks, receipts, logs
│   │   ├── wallet/               # Wallet, connected sends, BIP-39, BIP-32/44
│   │   └── contracts/            # Generic contract calls, ERC-20
│   ├── solana/                   # Solana
│   ├── base58/                   # Base58
│   ├── wasm/                     # C-ABI exports + js/ wrapper and ethers comparison
│   └── demo/                     # Ethereum demo entry point
├── docs/                         # Project page published with GitHub Pages
├── ROADMAP.md                    # Ethereum roadmap
├── ROADMAP_SOLANA.md             # Solana roadmap
├── INSTALL.md
└── AGENTS.md
```

## Current limitations

- **Not constant-time, not audited.** The pure-Blood u256 and secp256k1 code avoids overflow traps with wrapping ops but is not hardened against timing side channels, and Blood's own cryptography is early pre-alpha and unaudited. Do not trust it with funds you cannot lose.
- **Writes are exercised on a forked local node, not on a public chain.** The full path (fill, sign, broadcast, receipt, log decode) runs against anvil forking mainnet, including a real USDC transfer and approval. Nothing has been broadcast to a public network.
- **Solana is read-only.** Keys, signatures and reads work; transaction building does not exist yet.
- **No pooling, timeouts or retries** in either provider, and no WebSocket subscriptions.
- **Public RPC endpoints** with rate limits and no availability guarantee. `https://solana-rpc.publicnode.com` refuses indexed (token) requests.

## Roadmap

[ROADMAP.md](ROADMAP.md) for Ethereum, [ROADMAP_SOLANA.md](ROADMAP_SOLANA.md) for Solana.

## License

MIT - feel free to use, modify, and distribute.
