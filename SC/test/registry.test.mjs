import { test } from 'node:test';
import assert from 'node:assert/strict';
import ganache from 'ganache';
import { BrowserProvider, ContractFactory, id, ZeroHash, ZeroAddress } from 'ethers';
import { compile } from '../scripts/compile.mjs';
const artifact = compile();
async function setup() {
  const rpc = ganache.provider({
    logging: { quiet: true },
    chain: { chainId: 11155111, hardfork: 'shanghai' },
  });
  const p = new BrowserProvider(rpc, undefined, { cacheTimeout: -1 });
  const owner = await p.getSigner(0),
    learner = await p.getSigner(1),
    other = await p.getSigner(2);
  const c = await new ContractFactory(artifact.abi, artifact.bytecode, owner).deploy(
    await owner.getAddress(),
  );
  await c.waitForDeployment();
  return { c, owner, learner, other, rpc };
}
const rejected = async (fn) =>
  assert.rejects(async () => {
    const tx = await fn();
    await tx.wait();
  });
test('ERC-721 / ERC-5192 mint, ownership, metadata, immutable proof and revocation', async () => {
  const { c, owner, learner, rpc } = await setup();
  try {
    const key = id('certificate-1'),
      digest = id('canonical-payload'),
      recipient = await learner.getAddress(),
      tokenId = BigInt(key);
    for (const iface of ['0x01ffc9a7', '0x80ac58cd', '0x5b5e139f', '0xb45a3c0e'])
      assert.equal(await c.supportsInterface(iface), true);
    assert.equal(await c.supportsInterface('0xffffffff'), false);
    const receipt = await (await c.issue(key, digest, recipient)).wait();
    const logs = receipt.logs.map((l) => {
      try {
        return c.interface.parseLog(l);
      } catch {
        return null;
      }
    });
    assert.ok(
      logs.some(
        (l) =>
          l?.name === 'Transfer' &&
          l.args[0] === ZeroAddress &&
          l.args[1] === recipient &&
          l.args[2] === tokenId,
      ),
    );
    assert.ok(logs.some((l) => l?.name === 'Locked' && l.args[0] === tokenId));
    assert.equal(await c.ownerOf(tokenId), recipient);
    assert.equal(await c.balanceOf(recipient), 1n);
    assert.equal(await c.locked(tokenId), true);
    assert.equal((await c.certificates(key)).digest, digest);
    const metadata = JSON.parse(
      Buffer.from((await c.tokenURI(tokenId)).split(',')[1], 'base64').toString('utf8'),
    );
    assert.equal(metadata.attributes.find((a) => a.trait_type === 'Status').value, 'VALID');
    assert.ok(metadata.image.startsWith('data:image/svg+xml;base64,'));
    await rejected(() => c.issue(key, id('changed'), recipient));
    await rejected(() => c.connect(learner).revoke(key));
    await (await c.revoke(key)).wait();
    assert.equal((await c.certificates(key)).revoked, true);
    assert.equal(await c.ownerOf(tokenId), recipient);
    assert.equal(await c.locked(tokenId), true);
    const revoked = JSON.parse(
      Buffer.from((await c.tokenURI(tokenId)).split(',')[1], 'base64').toString('utf8'),
    );
    assert.equal(revoked.attributes.find((a) => a.trait_type === 'Status').value, 'REVOKED');
    await rejected(() => c.revoke(key));
  } finally {
    await rpc.disconnect();
  }
});
test('Soulbound blocks transfers and approvals before and after revocation', async () => {
  const { c, learner, other, rpc } = await setup();
  try {
    const key = id('locked'),
      tokenId = BigInt(key),
      from = await learner.getAddress(),
      to = await other.getAddress();
    await (await c.issue(key, id('digest'), from)).wait();
    for (const revoke of [false, true]) {
      if (revoke) await (await c.revoke(key)).wait();
      await rejected(() => c.connect(learner).transferFrom(from, to, tokenId));
      await rejected(() =>
        c.connect(learner)['safeTransferFrom(address,address,uint256)'](from, to, tokenId),
      );
      await rejected(() =>
        c
          .connect(learner)
          ['safeTransferFrom(address,address,uint256,bytes)'](from, to, tokenId, '0x'),
      );
      await rejected(() => c.connect(learner).approve(to, tokenId));
      await rejected(() => c.connect(learner).setApprovalForAll(to, true));
      assert.equal(await c.ownerOf(tokenId), from);
    }
  } finally {
    await rpc.disconnect();
  }
});
test('issuer access, invalid recipient, safe mint rollback and ownership handover', async () => {
  const { c, owner, learner, other, rpc } = await setup();
  try {
    const key = id('rights'),
      recipient = await learner.getAddress();
    await rejected(() => c.connect(other).issue(key, id('x'), recipient));
    await rejected(() => c.connect(other).setIssuer(recipient, true));
    await rejected(() => c.issue(ZeroHash, id('x'), recipient));
    await rejected(() => c.issue(key, ZeroHash, recipient));
    await rejected(() => c.issue(key, id('x'), ZeroAddress));
    await rejected(() => c.setIssuer(ZeroAddress, true));
    await rejected(() => c.revoke(key));
    await rejected(() => c.issue(key, id('x'), c.target));
    assert.equal((await c.certificates(key)).issuedAt, 0n);
    await (await c.setIssuer(await other.getAddress(), true)).wait();
    await (await c.connect(other).issue(key, id('x'), recipient)).wait();
    await (await c.setIssuer(await other.getAddress(), false)).wait();
    await rejected(() => c.connect(other).issue(id('next'), id('x'), recipient));
    await (await c.transferOwnership(await other.getAddress())).wait();
    await rejected(() => c.acceptOwnership());
    await (await c.connect(other).acceptOwnership()).wait();
    assert.equal(await c.owner(), await other.getAddress());
    await rejected(async () => c.setIssuer(await owner.getAddress(), false));
    await (await c.connect(other).revoke(key)).wait();
    await assert.rejects(() => c.ownerOf(123n));
    await assert.rejects(() => c.locked(123n));
    await assert.rejects(() => c.tokenURI(123n));
  } finally {
    await rpc.disconnect();
  }
});
