# triblood.solana

Solana reads, Ed25519 keys and SPL Token helpers in Blood. Addresses are Base58
strings, decoded and checked through [`base58`](../base58).

```sh
blood run triblood.solana.main   # derive an address, then read mainnet
blood test triblood.solana
```

## Keys

Ed25519 goes through the swappable `crypto.Crypto` service, so the caller picks
the backend. Secret seeds live in the linear `crypto.ed25519.SecretKey` and are
wiped on every path out.

```blood
provide { crypto.Unaudited } {
    let address: str = triblood.solana.address_from_seed(seed)?
    let signature: str = triblood.solana.sign_message(seed, message)?
    let ok: bool = triblood.solana.verify_message(address, message, signature)
}
```

`verify_message` fails closed to `false` on a malformed address or signature.
`address_from_keypair` takes the 64-byte `seed || public key` form and checks the
stored public key against the one the seed derives.

## Reads

```blood
provide { http.Client.Host } {
    let url: str = "https://solana-rpc.publicnode.com"
    let slot: u64 = triblood.solana.get_slot(url)?
    let lamports: u64 = triblood.solana.get_balance(url, address)?
    let latest: Blockhash = triblood.solana.get_latest_blockhash(url)?
    let info: Option<AccountInfo> = triblood.solana.get_account_info(url, address)?
    let supply: TokenAmount = triblood.solana.get_token_supply(url, mint)?
}
```

Also `get_block_height`, `get_version`, `get_minimum_balance_for_rent_exemption`,
`get_token_account_balance`, `get_token_balance_by_owner`, and
`request(url, method, params_json)` for anything not wrapped. Errors surface as
`triblood.solana.RpcError`.

Every caller-supplied address is decoded as a 32-byte Base58 key before it is
placed in the request body, so it cannot break out of its JSON string. Method
names are restricted to `[A-Za-z0-9_.-]`.

`AccountInfo.data` is the node's base64 payload, undecoded.

## Limits

Read-only: no transaction building or sending yet, see
[ROADMAP_SOLANA.md](../../ROADMAP_SOLANA.md). `crypto.Unaudited` is early
pre-alpha, unaudited and not constant-time; do not use it for production key
handling. `https://solana-rpc.publicnode.com` refuses indexed requests, so token
reads need an endpoint that serves them, such as
`https://api.mainnet-beta.solana.com`.
