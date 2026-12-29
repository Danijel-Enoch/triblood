# triblood.wasm

The signing and encoding half of triblood, built as a self-contained
WebAssembly module for a browser wallet extension. It imports nothing, needs no
capabilities and never touches the network: the extension keeps its own
transport and shows its own UI.

## Build

```sh
blood build triblood.wasm --target wasm32-unknown-unknown --emit cdylib -o triblood.wasm
```

About 420 KB. The module exports `memory`, `blood_alloc`, `blood_free` and the
`tb_*` functions below.

## Use from JavaScript

[`js/triblood.mjs`](js/triblood.mjs) wraps the raw exports in hex strings and
objects, so an extension never handles pointers.

```js
import { Triblood } from './triblood.mjs'

const tb = await Triblood.load(fetch(chrome.runtime.getURL('triblood.wasm')))

// Create or import an account.
const phrase = tb.createMnemonic(12)
const { address, privateKey } = tb.accountFromPhrase(phrase, 0)

// Sign what a page asks for.
const signature = tb.signMessage(privateKey, 'Sign in to example.com')
const typed = tb.signTypedData(privateKey, payloadFromPage)
const raw = tb.signTransaction(privateKey, {
  chainId: 1, nonce: 0, to: '0xA0b8…', value: 0n,
  gasLimit: 100000, maxFeePerGas: 50000000000n, maxPriorityFeePerGas: 1000000000n,
  data: tb.encodeCall('transfer(address,uint256)', [recipient, 1000000n]),
})
// Broadcast `raw` with eth_sendRawTransaction over your own transport.
```

Methods: `keccak256`, `id`, `addressFromPrivateKey`, `checksumAddress`,
`signMessage`, `recoverMessageAddress`, `verifyMessage`, `mnemonicFromEntropy`,
`createMnemonic`, `mnemonicIsValid`, `keyFromPhrase`, `accountFromPhrase`,
`encodeCall`, `decodeResult`, `signTransaction`, `transactionHash`,
`typedDataDigest`, `signTypedData`.

Numbers go in as bigints, numbers or `0x` strings, and come back as `0x`
strings, so nothing loses precision crossing the boundary.

## Checked against ethers

[`js/test.mjs`](js/test.mjs) runs every method beside ethers v6 and compares the
bytes.

```sh
blood build triblood.wasm --target wasm32-unknown-unknown --emit cdylib -o triblood.wasm
cd packages/wasm/js && npm install && node test.mjs ../../../triblood.wasm
```

29 checks: keccak-256, address derivation, EIP-55, `personal_sign` and its
recovery, BIP-39 phrases, BIP-44 accounts, ABI encoding and decoding, legacy
and EIP-1559 transactions, transaction hashes, EIP-712 digests and signatures,
and an ERC-2612 permit.

## Raw exports

Each `[u8]` argument is a `(pointer, length)` pair. Functions return 0 or a
byte count on success, and a negative code on failure: -1 bad argument,
-2 invalid private key, -3 signing failed, -4 bad encoding, -5 output buffer
too small.

| Export | Arguments |
| --- | --- |
| `tb_keccak256` | data, out(32) |
| `tb_address_from_private` | key(32), out(20) |
| `tb_checksum_address` | address(20), out → length |
| `tb_personal_sign` | key(32), message, out(65) |
| `tb_recover_message_address` | message, signature(65), out(20) |
| `tb_verify_message` | message, signature(65), address(20) → 0 or 1 |
| `tb_mnemonic_from_entropy` | entropy(16..32), out → length |
| `tb_mnemonic_is_valid` | phrase → 0 or 1 |
| `tb_key_from_phrase` | phrase, index, out(32) |
| `tb_encode_call` | signature, args JSON, out → length |
| `tb_decode_result_json` | spec, data, out → length |
| `tb_sign_transaction_json` | payload JSON, key(32), out → length |
| `tb_transaction_hash` | raw, out(32) |
| `tb_typed_data_digest` | payload JSON, out(32) |
| `tb_sign_typed_data_json` | payload JSON, key(32), out(65) |

## Limits

- Keys cross the boundary as plain bytes, because JavaScript has nowhere safer
  to keep them. The Blood side copies a key only for the length of one signing
  call and wipes the copy; the extension is responsible for what it holds.
- Blood's cryptography is early pre-alpha, unaudited and not constant-time.
  Read [the repository's limitations](../../README.md#current-limitations)
  before trusting it with real funds.
- `tb_sign_transaction_json` takes transaction types 0 and 2. Access lists
  (type 1) and blobs (type 3) are not implemented.
