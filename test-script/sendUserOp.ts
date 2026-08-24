/**
 * Pseudo-bundler: sign a UserOp as the account owner, submit via EntryPoint.handleOps.
 *
 * Prereqs: anvil running, EntryPoint + SimpleAccount deployed, account has ETH + EP deposit.
 * Run: npm run userop
 */
import { config } from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

// override:true so a work-laptop ETH_RPC_URL (mainnet) doesn't beat agent-vault/.env
config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env"),
  override: true,
});

const RPC = process.env.ETH_RPC_URL ?? "http://127.0.0.1:8545";
const ENTRYPOINT = required("ENTRYPOINT");
const ACCOUNT = required("ACCOUNT_ADDRESS");
const OWNER_KEY = required("PRIVATE_KEY");
const BUNDLER_KEY =
  process.env.BUNDLER_PRIVATE_KEY ??
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

const entryPointAbi = [
  "function getNonce(address sender, uint192 key) view returns (uint256)",
  "function getUserOpHash((address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature) userOp) view returns (bytes32)",
  "function handleOps((address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature)[] ops, address payable beneficiary)",
  "function balanceOf(address account) view returns (uint256)",
  "event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)",
] as const;

const accountAbi = [
  "function execute(address target, uint256 value, bytes data)",
  "function owner() view returns (address)",
] as const;

type PackedUserOperation = {
  sender: string;
  nonce: bigint;
  initCode: string;
  callData: string;
  accountGasLimits: string;
  preVerificationGas: bigint;
  gasFees: string;
  paymasterAndData: string;
  signature: string;
};

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name} in .env`);
  return v;
}

function packUints(high: bigint, low: bigint): string {
  return ethers.toBeHex((high << 128n) | low, 32);
}

async function main(): Promise<void> {
  const provider = new ethers.JsonRpcProvider(RPC);
  const owner = new ethers.Wallet(OWNER_KEY, provider);
  const bundler = new ethers.Wallet(BUNDLER_KEY, provider);
  const entryPoint = new ethers.Contract(ENTRYPOINT, entryPointAbi, bundler);
  const account = new ethers.Contract(ACCOUNT, accountAbi, provider);

  console.log("chainId", (await provider.getNetwork()).chainId.toString());
  console.log("owner  ", owner.address);
  console.log("account", ACCOUNT);
  console.log("ETH    ", ethers.formatEther(await provider.getBalance(ACCOUNT)));
  console.log("deposit", ethers.formatEther(await entryPoint.balanceOf(ACCOUNT)));

  const recipient = ethers.Wallet.createRandom().address;
  const callData = account.interface.encodeFunctionData("execute", [
    recipient,
    ethers.parseEther("0.01"),
    "0x",
  ]);

  const userOp: PackedUserOperation = {
    sender: ACCOUNT,
    nonce: await entryPoint.getNonce(ACCOUNT, 0),
    initCode: "0x",
    callData,
    accountGasLimits: packUints(500_000n, 200_000n),
    preVerificationGas: 50_000n,
    gasFees: packUints(ethers.parseUnits("1", "gwei"), ethers.parseUnits("1", "gwei")),
    paymasterAndData: "0x",
    signature: "0x",
  };

  const userOpHash: string = await entryPoint.getUserOpHash(userOp);
  userOp.signature = owner.signingKey.sign(userOpHash).serialized;
  console.log("userOpHash", userOpHash);

  const tx = await entryPoint.handleOps([userOp], bundler.address);
  const receipt = await tx.wait();
  if (!receipt) throw new Error("no receipt");
  console.log("handleOps", receipt.hash);

  for (const log of receipt.logs) {
    try {
      const parsed = entryPoint.interface.parseLog(log);
      if (parsed?.name === "UserOperationEvent") {
        console.log("success ", parsed.args.success);
        console.log("gasCost ", ethers.formatEther(parsed.args.actualGasCost), "ETH");
      }
    } catch {
      /* not an EntryPoint log */
    }
  }

  console.log("recipient", recipient);
  console.log("received ", ethers.formatEther(await provider.getBalance(recipient)), "ETH");
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
