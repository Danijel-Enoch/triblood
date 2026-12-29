# base58

Bitcoin-alphabet Base58 for Blood. Pure Blood: `caps: []`, no dependencies, so it
costs a depending package no capabilities.

```blood
let text: str = base58.encode(bytes)
let bytes: Vec<u8> = base58.decode(text)?
let pubkey: [u8; 32] = base58.decode_32("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA")?
let signature: [u8; 64] = base58.decode_64(text)?
```

`decode_32` and `decode_64` fail with `base58.Error.BadLength` unless the value is
exactly that many bytes, which is what makes them safe to use on untrusted input
such as a Solana address. `base58.Error.BadChar` carries the offending index.

Leading zero bytes encode as leading `1` characters and decode back, so a round
trip preserves length.

Encoding is the straightforward digit loop, which is quadratic in the input
length. That is the right shape for addresses, blockhashes and signatures. For
long inputs or bulk work, see [blood58](https://github.com/echohtp/blood58),
whose block-merging algorithm this package borrows its digit table from.

```sh
blood test base58
```
