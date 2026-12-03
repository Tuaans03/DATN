// Safe local environment and chain readiness check. Never prints private keys or RPC credentials.
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Wallet, JsonRpcProvider, Contract, formatEther, formatUnits } from 'ethers';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readEnv = (relative) => {
  const file = path.join(root, relative);
  return fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};
};
const be = readEnv('BE/.env');
const fe = readEnv('FE/.env.local');
const sc = readEnv('SC/.env');
const configured = (value) => Boolean(value && value.trim());
const host = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
};
const database = (() => {
  try {
    const url = new URL(be.DATABASE_URL);
    return {
      host: url.host,
      database: url.pathname.slice(1),
      user: url.username,
      password: url.password ? '[redacted]' : null,
    };
  } catch {
    return null;
  }
})();
const report = {
  files: {
    'BE/.env': configured(be.DATABASE_URL),
    'FE/.env.local': configured(fe.API_URL),
    'SC/.env': configured(sc.SEPOLIA_RPC_URL),
  },
  backend: {
    database,
    bind_address: be.BIND_ADDRESS || null,
    frontend_origin: be.FRONTEND_ORIGIN || null,
    rpc_host: host(be.SEPOLIA_RPC_URL),
    chain_id: be.CHAIN_ID || null,
    contract: be.CONTRACT_ADDRESS || null,
    trusted_registries: String(be.TRUSTED_CONTRACT_ADDRESSES || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean).length,
    signer_configured: configured(be.ISSUER_PRIVATE_KEY),
    confirmations: be.CHAIN_CONFIRMATIONS || null,
    token: be.TOKEN_ADDRESS || null,
    treasury: be.TREASURY_ADDRESS || null,
  },
  frontend: {
    api_url: fe.API_URL || null,
  },
  contracts: {
    rpc_host: host(sc.SEPOLIA_RPC_URL),
    contract: sc.CONTRACT_ADDRESS || null,
    deployer_configured: configured(sc.DEPLOYER_PRIVATE_KEY),
  },
};
if (configured(be.ISSUER_PRIVATE_KEY)) {
  try {
    report.backend.issuer_address = new Wallet(be.ISSUER_PRIVATE_KEY).address;
  } catch {
    report.backend.issuer_address = 'invalid private key';
  }
}
if (configured(be.SEPOLIA_RPC_URL) && configured(be.CONTRACT_ADDRESS)) {
  try {
    const provider = new JsonRpcProvider(be.SEPOLIA_RPC_URL, undefined, {
      staticNetwork: true,
    });
    report.chain = {
      chain_id: (await provider.getNetwork()).chainId.toString(),
      block_number: await provider.getBlockNumber(),
      contract_code_bytes: ((await provider.getCode(be.CONTRACT_ADDRESS)).length - 2) / 2,
    };
    if (report.backend.issuer_address && report.backend.issuer_address.startsWith('0x')) {
      report.chain.issuer_balance_eth = formatEther(
        await provider.getBalance(report.backend.issuer_address),
      );
      report.chain.issuer_nonce_pending = await provider.getTransactionCount(
        report.backend.issuer_address,
        'pending',
      );
    }
    const registry = new Contract(
      be.CONTRACT_ADDRESS,
      [
        'function owner() view returns (address)',
        'function issuers(address) view returns (bool)',
        'function supportsInterface(bytes4) view returns (bool)',
      ],
      provider,
    );
    report.chain.owner = await registry.owner();
    report.chain.supports_erc721 = await registry.supportsInterface('0x80ac58cd');
    report.chain.supports_erc5192 = await registry.supportsInterface('0xb45a3c0e');
    if (report.backend.issuer_address && report.backend.issuer_address.startsWith('0x')) {
      report.chain.issuer_authorized = await registry.issuers(report.backend.issuer_address);
    }
    if (configured(be.TOKEN_ADDRESS)) {
      try {
        const token = new Contract(
          be.TOKEN_ADDRESS,
          [
            'function symbol() view returns (string)',
            'function decimals() view returns (uint8)',
            'function balanceOf(address) view returns (uint256)',
          ],
          provider,
        );
        const decimals = Number(await token.decimals());
        const tokenReport = {
          address: be.TOKEN_ADDRESS,
          symbol: await token.symbol(),
          decimals,
        };
        if (report.backend.issuer_address && report.backend.issuer_address.startsWith('0x')) {
          tokenReport.issuer_balance = formatUnits(
            await token.balanceOf(report.backend.issuer_address),
            decimals,
          );
        }
        report.chain.token = tokenReport;
      } catch (error) {
        report.chain.token = {
          address: be.TOKEN_ADDRESS,
          error: error.shortMessage || error.message,
        };
      }
    }
    provider.destroy();
  } catch (error) {
    report.chain = { error: error.shortMessage || error.message };
  }
}
console.log(JSON.stringify(report, null, 2));
