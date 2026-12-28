# Installing triblood

## Option 1: Clone the repository (recommended)

```bash
# Install Blood if not already installed
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"

# Clone the package
git clone https://github.com/Danijel-Enoch/triblood.git

# Or use Blood's package system
blood pkg add Danijel-Enoch/triblood
```

## Option 2: Use Blood's package system

If Blood has a package registry configured:

```bash
# Add the package to your project
blood pkg add triblood

# Or install from GitHub directly
blood pkg add https://github.com/Danijel-Enoch/triblood
```

## Option 3: Copy the source files

Manually copy the package contents:

```bash
# Create a new Blood package
blood new my-project

# Copy triblood source files into my-project/
cp -r triblood/* my-project/

# Or add as a dependency reference
# In your package.blood, reference the dependency
```

## Using triblood in your Blood project

### Import and use the types

```blood
namespace myproject

// Import triblood types (assuming it's on your PATH)
type MyAddress = triblood.Address
type MyBlockNumber = triblood.BlockNumber

fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    // Initialize a wallet
    let private_key = alloc Bytes
    for i in 0..32 {
        private_key.push_u8(u8(0xaa + i))
    }

    let addr = triblood.init_wallet(private_key)
    std.sys.Stdio.write_out("Address: " ++ addr ++ "\n")
}
```

### Run checks and tests

```bash
cd my-project
blood check    # Type check
blood test     # Run tests
blood run      # Run the project
```

## Development

### Building from source

```bash
# Build the package
blood build --opt

# Or just run normally
blood run
```

### Adding to your own Blood packages

If you want to depend on triblood in your own Blood package:

1. Ensure triblood is on your PATH
2. Reference triblood types using the namespace prefix:
   ```blood
   let addr = triblood.init_wallet(key)
   ```
3. Or import specific functions:
   ```blood
   import triblood.init_wallet, triblood.keccak256
   ```

## Requirements

- Blood language runtime (v0.0.25+)
- 8GB+ RAM recommended (models requiring more will need offloading)
- Internet connection for HTTP RPC calls to Ethereum nodes