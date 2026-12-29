# triblood

The Ethereum half of triblood: an `ethers.js`-shaped library in Blood.

```sh
blood test triblood
blood run triblood.demo.main
```

## Modules

| Namespace | Holds |
| --- | --- |
| `triblood.crypto` | secp256k1 over a 256-bit field, ECDSA with RFC 6979 nonces, public key recovery, the EIP-191 message hash, 65-byte signatures |
| `triblood.utils` | EIP-55 checksum addresses, `parse_units` / `format_units` and the ether and gwei shorthands |
| `triblood.abi` | Solidity types and a signature parser, the ABI coder, selectors and event topics, EIP-712 typed data |
| `triblood.tx` | RLP, and one `Transaction` covering legacy (EIP-155) and type-2 (EIP-1559): unsigned serialization, signing, hash |
| `triblood.rpc` | Hex codecs and the JSON-RPC provider: reads, `eth_call`, gas estimation, logs, receipts, blocks, fee data, `eth_sendRawTransaction` |
| `triblood.wallet` | A linear `Wallet` whose key lives in a heap-boxed `Secret`, message / typed-data / transaction signing, connected sends, BIP-39 mnemonics and BIP-32/44 derivation |
| `triblood.contracts` | Call any contract by signature, and a full ERC-20 with reads, writes and `Transfer` log decoding |

## Shape of a program

```blood
let wallet: triblood.wallet.Wallet = triblood.wallet.Wallet.from_phrase(phrase, 0u64)?
defer wallet.wipe()

provide { http.Client.Host } {
    // Read.
    let balance: uint.U256 = triblood.rpc.get_balance(url, wallet.address())?
    let symbol: str = triblood.contracts.symbol(url, token)?
    let held: str = triblood.contracts.balance_text(url, token, wallet.address())?

    // Call any contract by signature.
    let args: Vec<triblood.abi.Value> = [triblood.abi.Value.Address { value: owner }]
    let values: Vec<triblood.abi.Value> = triblood.contracts.read(url, token, "balanceOf(address)", args, "(uint256)")?

    // Write: nonce, chain id, fees and gas are filled in from the node.
    let hash: [u8; 32] = triblood.contracts.transfer(wallet, url, token, recipient, amount)?
    let receipt: triblood.rpc.Receipt = triblood.wallet.wait_for_receipt(url, hash, 30u64, 2000u64)?
    assert receipt.status == 1u64
}
```

Signing needs no capabilities at all, which is what lets
[`packages/wasm`](../wasm) build it for a browser extension.

See the [repository README](../../README.md) for the full map against ethers,
and [ROADMAP.md](../../ROADMAP.md) for what is next.
