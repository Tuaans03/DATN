// Independent verification of a proof exported by the web application.
import 'dotenv/config';
import fs from 'node:fs';
import { Contract, JsonRpcProvider, keccak256, toUtf8Bytes, isAddress } from 'ethers';
import { compile } from './compile.mjs';
const filename = process.argv[2];
if (!filename) throw new Error('Usage: npm run verify -- /path/to/exported-proof.json');
const p = JSON.parse(fs.readFileSync(filename, 'utf8'));
const payload = typeof p.payload === 'string' ? p.payload : JSON.stringify(p.payload);
const content = JSON.parse(payload);
const trusted = process.env.CONTRACT_ADDRESS;
if (!isAddress(trusted ?? ''))
  throw new Error('Set trusted CONTRACT_ADDRESS in SC/.env independently of the downloaded file');
if (
  p.chain_id !== 11155111 ||
  content.chain_id !== 11155111 ||
  p.contract_address.toLowerCase() !== trusted.toLowerCase() ||
  content.contract_address.toLowerCase() !== trusted.toLowerCase()
)
  throw new Error('Proof network/registry does not match trusted Sepolia configuration');
const expectedKey = keccak256(toUtf8Bytes('edu-bchain:certificate:' + content.certificate_id));
if (p.chain_key !== expectedKey) throw new Error('Certificate ID/key mismatch');
const digest = keccak256(toUtf8Bytes(payload));
if (digest !== p.digest) throw new Error('File payload/hash mismatch');
const provider = new JsonRpcProvider(
  process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com',
);
if ((await provider.getNetwork()).chainId !== 11155111n) throw new Error('RPC is not Sepolia');
const contract = new Contract(trusted, compile().abi, provider);
const head = await provider.getBlockNumber();
const blockTag = Math.max(0, head - 1);
const cert = await contract.certificates(expectedKey, { blockTag });
if (cert.issuedAt === 0n) throw new Error('No certificate at the confirmed block');
if (cert.digest !== digest) throw new Error('On-chain hash does not match');
if (content.version === 2) {
  if (!content.recipient_address) throw new Error('NFT recipient missing from payload');
  const tokenId = BigInt(expectedKey);
  if (
    !(await contract.supportsInterface('0x80ac58cd')) ||
    !(await contract.supportsInterface('0xb45a3c0e'))
  )
    throw new Error('Registry does not implement ERC-721 / ERC-5192');
  if (
    (await contract.ownerOf(tokenId, { blockTag })).toLowerCase() !==
    content.recipient_address.toLowerCase()
  )
    throw new Error('NFT owner does not match recipient');
  if (!(await contract.locked(tokenId, { blockTag })))
    throw new Error('Certificate NFT is not locked');
}
if (cert.revoked) throw new Error('Certificate is revoked');
const latest = await contract.certificates(expectedKey);
if (latest.revoked) throw new Error('Revocation observed in latest state');
console.log(
  'VALID at confirmed block',
  blockTag,
  '; certificate:',
  content.certificate_id,
  '; issuer:',
  cert.issuer,
);
