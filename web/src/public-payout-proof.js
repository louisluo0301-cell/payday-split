import { AbiCoder, Interface, ZeroAddress, parseUnits } from 'ethers';
import { REACTIVE_ABI, SPLIT_ABI, TOKEN_ABI } from './contract-abi.generated.js';
import { incomeTransfers, parseIncomeHash } from './income-evidence.js';

const sepolia = {
  name: 'Sepolia',
  id: 11155111n,
  endpoints: ['https://1rpc.io/sepolia', 'https://api.zan.top/eth-sepolia'],
};
const lasna = { name: 'Lasna', id: 5318007n, endpoints: ['https://lasna-rpc.rnk.dev/'] };
const systemAddress = '0x8888888888888888888888888888888888888888';
const system = new Interface([
  'event CallbackRequest(uint256 indexed chainId, address indexed sender, address indexed recipient, uint8 version, bytes config)',
]);
const token = new Interface(TOKEN_ABI);
const reactive = new Interface(REACTIVE_ABI);
const split = new Interface(SPLIT_ABI);
const abi = AbiCoder.defaultAbiCoder();
const sameAddress = (actual, expected) => actual?.toLowerCase() === expected.toLowerCase();

function receiptHash(stage) {
  return parseIncomeHash(new URL(stage.url).pathname.split('/').pop());
}

function assertProof(condition, detail) {
  if (!condition) throw new Error(detail);
}

function eventLogs(receipt, address, iface, name) {
  const fragment = iface.getEvent(name);
  return receipt.logs
    .filter(log => !log.removed && sameAddress(log.address, address) && log.topics[0] === fragment.topicHash)
    .map(log => iface.decodeEventLog(fragment, log.data, log.topics));
}

function checkReceipt(receipt, stage, target, label) {
  assertProof(receipt?.transactionHash?.toLowerCase() === receiptHash(stage)
    && BigInt(receipt.blockNumber) === BigInt(stage.block)
    && BigInt(receipt.status) === 1n
    && sameAddress(receipt.to, target), `${label} receipt does not match the published transaction.`);
}

export function verifyPublishedPayout({ origin, reaction, callback }, evidence) {
  const { contracts, rule } = evidence;
  checkReceipt(origin, evidence.origin, contracts.token, 'Income');
  checkReceipt(reaction, evidence.react, systemAddress, 'Lasna');
  checkReceipt(callback, evidence.callback, contracts.proxy, 'Destination');

  const hash = receiptHash(evidence.origin);
  const logIndex = BigInt(evidence.origin.logIndex);
  const income = incomeTransfers({
    hash,
    status: 1,
    blockNumber: Number(BigInt(origin.blockNumber)),
    blockHash: origin.blockHash,
    logs: origin.logs.map(log => ({ ...log, index: Number(BigInt(log.logIndex)) })),
  }, hash, rule.user, contracts.token).find(transfer => BigInt(transfer.logIndex) === logIndex);
  assertProof(income?.amount === parseUnits(evidence.origin.amountDUSDC, 6), 'Published income log does not match the token, wallet, index and amount.');

  const originKey = log => log.originTxHash === BigInt(hash)
    && log.logIndex === logIndex
    && sameAddress(log.user, rule.user) && sameAddress(log.token, contracts.token);
  const seen = eventLogs(reaction, contracts.reactive, reactive, 'Seen');
  assertProof(seen.filter(log => originKey(log) && log.amount === income.amount).length === 1,
    'Lasna did not record this exact income event.');

  const requests = eventLogs(reaction, systemAddress, system, 'CallbackRequest')
    .filter(log => log.chainId === sepolia.id && sameAddress(log.sender, contracts.reactive)
      && sameAddress(log.recipient, contracts.split) && log.version === 0n);
  assertProof(requests.length === 1, 'Lasna did not post the expected system callback request.');
  const [request] = abi.decode(['tuple(uint256 chainId, address recipient, uint64 gasLimit, bytes payload)'], requests[0].config);
  const [sender, user, asset, amount, version, sourceHash, sourceIndex] = split.decodeFunctionData('executeSplit', request.payload);
  assertProof(request.chainId === sepolia.id && sameAddress(request.recipient, contracts.split)
    && sender === ZeroAddress && sameAddress(user, rule.user) && sameAddress(asset, contracts.token)
    && amount === income.amount && version === BigInt(rule.version)
    && sourceHash === BigInt(hash) && sourceIndex === logIndex,
  'The posted callback payload does not match the income and rule version.');

  const splits = eventLogs(callback, contracts.split, split, 'Split').filter(originKey);
  const remainders = eventLogs(callback, contracts.split, split, 'Retained').filter(originKey);
  assertProof(splits.length === 1 && remainders.length === 1, 'The callback did not emit the expected payout and retained records.');
  const payout = splits[0];
  const retained = remainders[0];
  assertProof(payout.version === version && retained.version === version && payout.paycheck === income.amount
    && payout.amount === parseUnits(evidence.callback.distributedDUSDC, 6)
    && retained.amount === parseUnits(evidence.callback.retainedDUSDC, 6)
    && payout.amount + retained.amount === income.amount && sameAddress(payout.payee, rule.payee),
  'The destination records do not reconcile with the original income.');

  const transfers = eventLogs(callback, contracts.token, token, 'Transfer').filter(log =>
    sameAddress(log.from, rule.user) && sameAddress(log.to, rule.payee) && log.value === payout.amount);
  assertProof(transfers.length === 1, 'The destination receipt did not contain the matching token transfer.');
  return { index: evidence.origin.logIndex, income: income.amount, paid: payout.amount, retained: retained.amount };
}

async function readNetwork(network, hashes, fetchRpc) {
  for (const endpoint of network.endpoints) {
    const signal = AbortSignal.timeout(6000);
    async function read(method, params) {
      const response = await fetchRpc(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal,
      });
      if (!response.ok) throw new Error('RPC request failed.');
      const message = await response.json();
      if (message.id !== 1 || message.error || message.result == null) throw new Error('RPC response unavailable.');
      return message.result;
    }
    try {
      const [chain, ...receipts] = await Promise.all([
        read('eth_chainId', []),
        ...hashes.map(hash => read('eth_getTransactionReceipt', [hash])),
      ]);
      if (BigInt(chain) === network.id) return receipts;
    } catch {
      // Retry with the next public endpoint when configured.
    }
  }
  throw new Error(`${network.name} RPC did not return the historical receipts. Try again or follow the explorer links.`);
}

export async function readPublishedPayout(evidence, fetchRpc = fetch) {
  const [[origin, callback], [reaction]] = await Promise.all([
    readNetwork(sepolia, [receiptHash(evidence.origin), receiptHash(evidence.callback)], fetchRpc),
    readNetwork(lasna, [receiptHash(evidence.react)], fetchRpc),
  ]);
  return { origin, reaction, callback };
}
