import 'dotenv/config';
import { Contract, JsonRpcProvider, Wallet, isAddress } from 'ethers';
import { compile } from './compile.mjs';
const [issuer, enabled] = process.argv.slice(2);
if (!isAddress(issuer ?? '') || !['true', 'false'].includes(enabled))
  throw new Error('Usage: npm run set-issuer -- 0xIssuerAddress true|false');
const { SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, CONTRACT_ADDRESS } = process.env;
if (!SEPOLIA_RPC_URL || !DEPLOYER_PRIVATE_KEY || !isAddress(CONTRACT_ADDRESS ?? ''))
  throw new Error('Configure SC/.env: SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, CONTRACT_ADDRESS');
const provider = new JsonRpcProvider(SEPOLIA_RPC_URL);
if ((await provider.getNetwork()).chainId !== 11155111n) throw new Error('Sepolia only');
const wallet = new Wallet(DEPLOYER_PRIVATE_KEY, provider),
  contract = new Contract(CONTRACT_ADDRESS, compile().abi, wallet);
if ((await contract.owner()).toLowerCase() !== wallet.address.toLowerCase())
  throw new Error('Signer is not contract owner');
const tx = await contract.setIssuer(issuer, enabled === 'true');
console.log('Submitted:', tx.hash);
await tx.wait(2);
console.log('Issuer permission updated.');
