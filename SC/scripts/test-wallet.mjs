import assert from 'node:assert/strict';
import { Wallet } from 'ethers';
// Synthetic learner wallet: signs only the server challenge; never funds or sends transactions.
export async function linkTestWallet(call, cookie) {
  const wallet = Wallet.createRandom();
  const challenge = (
    await call('POST', '/my/wallet/challenge', { address: wallet.address }, cookie)
  ).data;
  assert.ok(challenge.message.includes('Chain ID: 11155111'));
  const signature = await wallet.signMessage(challenge.message);
  const verified = (
    await call(
      'POST',
      '/my/wallet/verify',
      { challenge_id: challenge.challenge_id, signature },
      cookie,
    )
  ).data;
  assert.equal(verified.address, wallet.address.toLowerCase());
  return wallet;
}
export async function checkNft(registry, proof, wallet) {
  const tokenId = BigInt(proof.chain_key);
  assert.equal(proof.standard, 'ERC-721 / ERC-5192');
  assert.equal(proof.token_id, tokenId.toString());
  assert.equal(proof.recipient_address, wallet.address.toLowerCase());
  assert.equal((await registry.ownerOf(tokenId)).toLowerCase(), wallet.address.toLowerCase());
  assert.equal(await registry.locked(tokenId), true);
  assert.equal(await registry.supportsInterface('0x80ac58cd'), true);
  assert.equal(await registry.supportsInterface('0xb45a3c0e'), true);
  const metadata = JSON.parse(
    Buffer.from((await registry.tokenURI(tokenId)).split(',')[1], 'base64').toString('utf8'),
  );
  assert.equal(
    metadata.attributes.find((a) => a.trait_type === 'Status').value,
    proof.verification === 'revoked' ? 'REVOKED' : 'VALID',
  );
  assert.equal(metadata.attributes.find((a) => a.trait_type === 'Digest').value, proof.digest);
  // eth_call simulates the owner transfer without sending a transaction or spending learner gas.
  await assert.rejects(
    () =>
      registry.transferFrom.staticCall(wallet.address, Wallet.createRandom().address, tokenId, {
        from: wallet.address,
        gasPrice: 0n,
      }),
    (error) => error.data === registry.interface.getError('Soulbound').selector,
    'Transfer must revert specifically with Soulbound, not due to missing gas or another RPC error',
  );
  return {
    tokenId: tokenId.toString(),
    owner: wallet.address,
    locked: true,
    transferRejected: true,
    metadataStatus: metadata.attributes.find((a) => a.trait_type === 'Status').value,
  };
}
