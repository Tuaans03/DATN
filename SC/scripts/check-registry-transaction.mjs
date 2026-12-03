import assert from 'node:assert/strict';

/** Verify an actual Sepolia transaction, calldata, canonical receipt and registry event. */
export async function checkRegistryTransaction(provider, registry, hash, expected) {
  assert.equal((await provider.getNetwork()).chainId, 11155111n, 'Sepolia network required');
  const address = (await registry.getAddress()).toLowerCase();
  const [transaction, receipt, head] = await Promise.all([
    provider.getTransaction(hash),
    provider.getTransactionReceipt(hash),
    provider.getBlockNumber(),
  ]);
  assert.ok(transaction && receipt, 'Transaction and receipt must exist on Sepolia');
  assert.equal(transaction.chainId, 11155111n);
  assert.equal(
    transaction.to?.toLowerCase(),
    address,
    'Transaction must call the configured registry',
  );
  assert.equal(transaction.from.toLowerCase(), expected.sender.toLowerCase());
  assert.equal(receipt.status, 1, 'Transaction must succeed');
  assert.equal(receipt.to?.toLowerCase(), address);
  const block = await provider.getBlock(receipt.blockNumber);
  assert.equal(block?.hash, receipt.blockHash, 'Receipt must belong to the canonical block');
  const confirmations = head - receipt.blockNumber + 1;
  assert.ok(confirmations >= (expected.confirmations ?? 2), 'Not enough confirmations');
  const call = registry.interface.parseTransaction({
    data: transaction.data,
    value: transaction.value,
  });
  assert.equal(call?.name, expected.method);
  assert.equal(call.args[0], expected.key, 'Calldata must reference the same certificate');
  const eventName = expected.method === 'issue' ? 'CertificateIssued' : 'CertificateRevoked';
  let matching;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== address) continue;
    try {
      const event = registry.interface.parseLog(log);
      if (event?.name === eventName && event.args[0] === expected.key) matching = { event, log };
    } catch {
      /* Ignore unrelated logs, never treat them as proof. */
    }
  }
  assert.ok(matching, 'Expected certificate event must be emitted by the registry itself');
  const eventSender = expected.method === 'issue' ? matching.event.args[2] : matching.event.args[1];
  assert.equal(eventSender.toLowerCase(), expected.sender.toLowerCase());
  let nftMint = null;
  if (expected.method === 'issue') {
    assert.equal(call.args[1], expected.digest);
    if (call.args.length === 3) {
      const recipient = call.args[2];
      const nftEvents = receipt.logs
        .filter((log) => log.address.toLowerCase() === address)
        .map((log) => {
          try {
            return registry.interface.parseLog(log);
          } catch {
            return null;
          }
        });
      assert.ok(
        nftEvents.some(
          (event) =>
            event?.name === 'Transfer' &&
            event.args[0] === '0x0000000000000000000000000000000000000000' &&
            event.args[1].toLowerCase() === recipient.toLowerCase() &&
            event.args[2] === BigInt(expected.key),
        ),
        'ERC-721 mint Transfer required',
      );
      assert.ok(
        nftEvents.some(
          (event) => event?.name === 'Locked' && event.args[0] === BigInt(expected.key),
        ),
        'ERC-5192 Locked event required',
      );
      nftMint = {
        recipient,
        tokenId: BigInt(expected.key).toString(),
        events: ['Transfer', 'Locked'],
      };
    }
    assert.equal(
      matching.event.args[1],
      expected.digest,
      'Event digest must match canonical payload',
    );
  }
  return {
    hash,
    to: transaction.to,
    from: transaction.from,
    method: call.name,
    status: receipt.status,
    blockNumber: receipt.blockNumber,
    blockHash: receipt.blockHash,
    confirmationsAtCheck: confirmations,
    event: {
      name: eventName,
      address: matching.log.address,
      logIndex: matching.log.index,
      certificateKey: expected.key,
      ...(expected.method === 'issue'
        ? { digest: expected.digest, issuer: eventSender }
        : { by: eventSender }),
    },
    ...(nftMint ? { nftMint } : {}),
    explorer: 'https://sepolia.etherscan.io/tx/' + hash,
  };
}
