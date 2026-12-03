import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import solc from 'solc';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function compileContract(sourceFile, contractName, artifactName) {
  const input = {
    language: 'Solidity',
    sources: {
      [sourceFile]: {
        content: fs.readFileSync(path.join(root, 'contracts', sourceFile), 'utf8'),
      },
    },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'shanghai',
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };
  const output = JSON.parse(
    solc.compile(JSON.stringify(input), {
      import: (name) => {
        if (!name.startsWith('@openzeppelin/contracts/') || name.includes('..'))
          return { error: 'Unsupported import' };
        try {
          return { contents: fs.readFileSync(path.join(root, 'node_modules', name), 'utf8') };
        } catch {
          return { error: 'Import not found: ' + name };
        }
      },
    }),
  );
  const errors = (output.errors ?? []).filter((e) => e.severity === 'error');
  if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join('\n'));
  const contract = output.contracts[sourceFile][contractName];
  const artifact = {
    compiler: solc.version(),
    evmVersion: 'shanghai',
    abi: contract.abi,
    bytecode: '0x' + contract.evm.bytecode.object,
  };
  fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'artifacts', artifactName + '.json'),
    JSON.stringify(artifact, null, 2) + '\n',
  );
  return artifact;
}

export function compile() {
  return compileContract('CertificateRegistry.sol', 'CertificateRegistry', 'CertificateRegistry');
}

export function compileToken() {
  return compileContract('EduToken.sol', 'EduToken', 'EduToken');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  compile();
  compileToken();
  console.log('CertificateRegistry and EduToken compiled.');
}
