import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readPublishedPayout, verifyPublishedPayout } from '../src/public-payout-proof.js';

const json = async file => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
const evidence = await json('../../deployments/paydaysplit-sepolia-lasna.evidence.json');
const receipts = await json('./fixtures/public-payout-receipts.json');

test('matches the recorded public ERC-20 income, Lasna payload, and destination token transfer', () => {
  assert.deepEqual(verifyPublishedPayout(receipts, evidence), {
    index: 24, income: 1_000_000_000n, paid: 300_000_000n, retained: 700_000_000n,
  });
});

test('rejects a different event index, missing system callback, and payout events with no token movement', () => {
  const otherIndex = structuredClone(receipts);
  otherIndex.origin.logs[0].logIndex = '0x19';
  assert.throws(() => verifyPublishedPayout(otherIndex, evidence), /income log does not match/);

  const noRequest = structuredClone(receipts);
  noRequest.reaction.logs.pop();
  assert.throws(() => verifyPublishedPayout(noRequest, evidence), /system callback request/);

  const noActualTransfer = structuredClone(receipts);
  noActualTransfer.callback.logs = noActualTransfer.callback.logs.filter(
    log => log.address.toLowerCase() !== evidence.contracts.token.toLowerCase());
  assert.throws(() => verifyPublishedPayout(noActualTransfer, evidence), /matching token transfer/);
});

test('uses the next Sepolia RPC when the primary endpoint reports the wrong chain', async () => {
  const byHash = new Map(Object.values(receipts).map(receipt => [receipt.transactionHash, receipt]));
  const endpoints = new Set();
  const fetchRpc = async (endpoint, request) => {
    const { method, params } = JSON.parse(request.body);
    endpoints.add(endpoint);
    const chain = endpoint.includes('lasna') ? '0x512577' : endpoint.includes('zan') ? '0xaa36a7' : '0x1';
    return { ok: true, json: async () => ({ id: 1, result: method === 'eth_chainId' ? chain : byHash.get(params[0]) }) };
  };
  assert.deepEqual(await readPublishedPayout(evidence, fetchRpc), receipts);
  assert.equal(endpoints.size, 3);
});
