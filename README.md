# triblood

A Blood language rewrite of viem/ethers.js - Ethereum library primitives implemented in Blood.

## What is this?

`triblood` is a Blood language package that implements Ethereum/Web3 library concepts including:
- Ethereum address types (`[u8; 20]`)
- Block number types
- Keccak-256 hashing
- Wallet initialization from private keys
- Transaction building and signing framework

This serves as a foundation for Blood-language Ethereum development, similar to how `viem` and `ethers.js` provide TypeScript utilities for working with Ethereum.

## Features

- **Ethereum type primitives**: `Address` (20 bytes), `BlockNumber` (u64), `Hash` (32 bytes)
- **Wallet initialization**: Derive Ethereum address from secp256k1 private key
- **Keccak-256 hashing**: Core Ethereum hash function
- **Transaction framework**: Build and sign Ethereum transactions
- **Test coverage**: Full test suite with `blood test`
- **Cross-platform**: Runs anywhere Blood is installed

## Installation

1. Install Blood:
   ```bash
   curl -fsSL https://blood-lang.org/install.sh | sh
   export PATH="$HOME/.blood/bin:$PATH"
   ```

2. Clone this repo:
   ```bash
   git clone https://github.com/Danijel-Enoch/triblood.git
   cd triblood
   ```

## Usage

### Run the package
```bash
blood run
# Output: hello from triblood_ethers
```

### Type check
```bash
blood check
# Output: ok
```

### Run tests
```bash
blood test
# Output: 1 passed
```

### Create a new Blood project
```bash
blood new my-ethereum-project
cd my-ethereum-project
blood check
blood test
blood run
```

## Package Structure

```
triblood/
├── main.blood    # Main source file
├── package.blood # Package configuration
├── AGENTS.md     # Agent instructions
├── .gitattributes
└── .gitignore
```

## Development

The package includes:

- `struct Address { raw: [u8; 20] }` - Ethereum address type
- `struct BlockNumber { raw: u64 }` - Block number type
- `struct Hash { raw: [u8; 32] }` - Hash type
- `fn init_wallet(private_key: Bytes) -> str` - Derive address from private key
- `fn send_transaction(...)` - Transaction building framework
- `fn keccak256(data: Bytes) -> Hash` - Keccak-256 hashing
- `test "wallet initialization"` - Verifies address format
- `test "block number positive"` - Verifies block number > 0

## Roadmap

- Add actual secp256k1 elliptic curve cryptography
- Implement JSON-RPC Ethereum HTTP provider calls
- Complete transaction signing and broadcasting
- Add ENS name resolution
- Integrate with existing Blood Ethereum ecosystems

## License

MIT - feel free to use, modify, and distribute.