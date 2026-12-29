# Installing triblood

## 1. Install the Blood toolchain

```bash
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"
```

The workspace pins toolchain `0.0.26` in `workspace.blood`. If you have a
different one installed, `blood` offers to fetch the pinned version; you can
also install it yourself:

```bash
blood toolchain install 0.0.26
blood toolchain list            # * marks the version you are running
```

`BLOOD_TOOLCHAIN=local` ignores the pin if you want to try another version.

## 2. Get the code

```bash
git clone https://github.com/Danijel-Enoch/triblood.git
cd triblood
blood check
blood test
```

`blood pkg lock` refreshes `package.lock` if you change the toolchain pin, since
Blood's own packages lock to the matching release tag.

## 3. Run it

```bash
blood run triblood.main          # Ethereum: derive an address, query mainnet
blood run triblood.solana.main   # Solana: derive an address, read mainnet
```

Both need network access.

## Using triblood in your own package

triblood is three workspace members. Depend on the ones you need. There is no
central registry, so point at this repository:

```blood
Package {
    name: "myproject"
    entry: "myproject.main"
    deps: [
        Dep { name: "base58", source: .Git { url: "https://github.com/Danijel-Enoch/triblood.git", branch: "main", path: "packages/base58" } }
        Dep { name: "triblood", source: .Git { url: "https://github.com/Danijel-Enoch/triblood.git", branch: "main", path: "packages/triblood" }, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    ]
    grants: [
        Grant { via: ["triblood", "http"], caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
        Grant { via: ["triblood", "http", "schedule"], caps: [.Clock] }
        Grant { via: ["triblood", "http", "tls"], caps: [.Fs] }
        Grant { via: ["triblood", "http", "tls.io"], caps: [.Fs, .Net] }
    ]
}
```

Then `blood pkg lock`. Anything reaching the network needs those capabilities
granted down the chain; `base58` needs none.

Or copy the member folder you want into your own workspace and list it in
`workspace.blood`.

## Working in this repository

```bash
blood check                     # every member
blood check triblood.solana     # one member
blood test base58
blood lint
```

## Requirements

- Blood toolchain 0.0.26 (Clang 16+ and LLD for builds)
- Network access for the live tests and both demos
