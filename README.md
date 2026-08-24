# agent-vault

Constrained wallets for agents: ERC-4337 accounts, policy paymasters, and session keys so an agent can spend — only within limits you set.

## Layout

```
src/           # Solidity (Foundry)
script/        # Forge deploy scripts
test/          # Forge tests
test-script/   # TypeScript off-chain scripts (pseudo-bundler, later agent)
```

## Setup

```sh
# Solidity deps already via forge install
forge build

# Off-chain
npm install
cp .env.example .env   # then set ACCOUNT_ADDRESS
```

## Local flow

```sh
# terminal 1
anvil

# deploy EntryPoint (from eth-infinitism clone, v0.8 or v0.9 — match SimpleAccount constant)
# deploy SimpleAccount:
forge script script/DeploySimpleAccount.s.sol --rpc-url http://127.0.0.1:8545 --broadcast

# fund account ETH + EntryPoint deposit (see tutorial), then:
npm run userop
```

## Scripts

| Command             | What                                      |
| ------------------- | ----------------------------------------- |
| `npm run userop`    | Sign UserOp + `handleOps` (you = bundler) |
| `npm run typecheck` | `tsc --noEmit`                            |
| `forge test`        | Solidity tests                            |
