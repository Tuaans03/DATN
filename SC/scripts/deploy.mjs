import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { JsonRpcProvider, Wallet, ContractFactory } from 'ethers';
import { compile } from './compile.mjs';
const { SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY } = process.env;
if (!SEPOLIA_RPC_URL || !DEPLOYER_PRIVATE_KEY)
  throw new Error('Set SEPOLIA_RPC_URL and DEPLOYER_PRIVATE_KEY in SC/.env');
if (!/^0x[0-9a-fA-F]{64}$/.test(DEPLOYER_PRIVATE_KEY))
  throw new Error('DEPLOYER_PRIVATE_KEY must be a 0x-prefixed 32-byte key.');
const deploymentFile = process.env.DEPLOYMENT_FILE || 'deployments/sepolia.json';
if (fs.existsSync(deploymentFile))
  throw new Error(
    'Deployment record already exists. Inspect its transaction before deploying again.',
  );
const provider = new JsonRpcProvider(SEPOLIA_RPC_URL);
if ((await provider.getNetwork()).chainId !== 11155111n)
  throw new Error('Deployment is restricted to Sepolia (11155111).');
const wallet = new Wallet(DEPLOYER_PRIVATE_KEY, provider);
const artifact = compile();
const contract = await new ContractFactory(artifact.abi, artifact.bytecode, wallet).deploy(
  wallet.address,
);
console.log('Submitted:', contract.deploymentTransaction().hash);
const record = {
  chainId: 11155111,
  address: await contract.getAddress(),
  owner: wallet.address,
  transactionHash: contract.deploymentTransaction().hash,
  compiler: artifact.compiler,
  standard: 'ERC-721 / ERC-5192',
  status: 'submitted',
};
fs.mkdirSync(path.dirname(deploymentFile), { recursive: true });
fs.writeFileSync(deploymentFile, JSON.stringify(record, null, 2) + '\n');
const receipt = await contract.deploymentTransaction().wait(2, 180_000);
if (!receipt || receipt.status !== 1) throw new Error('Deployment transaction did not succeed.');
record.status = 'confirmed';
record.blockNumber = receipt.blockNumber;
record.blockHash = receipt.blockHash;
fs.writeFileSync(deploymentFile, JSON.stringify(record, null, 2) + '\n');
console.log(
  'Contract:',
  record.address,
  '\nCopy address to BE CONTRACT_ADDRESS. Grant issuer permission if backend uses a different wallet.',
);
