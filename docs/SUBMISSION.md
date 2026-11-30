# PaydaySplit — Reactive Omni Buildathon

**Track 2 · Set It and Forget It · Lasna testnet**

PaydaySplit automatically splits stablecoin income into bills, tax reserves and savings, with the remainder staying in the receiving wallet.

- [Public source code](https://github.com/louisluo0301-cell/payday-split) · [MIT license](../LICENSE)
- [Live wallet-free stress test](https://louisluo0301-cell.github.io/payday-split/?stress=approval#stress-test)
- [Rehearse the next income](https://louisluo0301-cell.github.io/payday-split/?demo=1#rehearsal)
- [2:30 Buildathon demo with English narration and captions](https://raw.githubusercontent.com/louisluo0301-cell/payday-split/main/docs/payday-split-demo.mp4) · [English subtitles](payday-split-demo-en.srt) · [Demo Day archive](demo-day/README.md)
- [Official DoraHacks event](https://dorahacks.io/hackathon/reactive-omni-buildathon/detail)

## Build description

The demo shows an income rehearsal at 0:36, the low-approval and wallet-reserve scenarios at 1:10, public testnet receipt verification at 1:36, and the Reactive callback flow at 2:07. The English narration is AI-generated.

Freelancers, creators and small teams receive irregular payments. PaydaySplit lets a recipient set an ordered plan once, using fixed amounts, percentages of gross income, or both. Each matching deposit can fund up to eight destinations, subject to the recipient's allowance, remaining balance and configured limits.

On Lasna, the Reactive contract mirrors the recipient's rule version, subscribes to the relevant ERC-20 transfer events and filters zero-value transfers, self-transfers and eligible bucket returns. It checks its callback budget and asks the Omni system to deliver a versioned callback. On Sepolia, the payout contract verifies the official proxy and authenticated sender, checks the rule version and deduplicates by origin transaction hash and log index. It then records the amount paid to each destination and the amount retained.

Users can try a plan without a wallet, review live approvals and payouts on supported deployments, and inspect the receipt for an individual income event. A failing destination can be skipped, and an unprocessed event has an explicit recovery path. The code uses Solidity 0.8.29, Foundry, Reactive Omni libraries, Vite and ethers.

## Stress test

[Open the live stress test](https://louisluo0301-cell.github.io/payday-split/?stress=approval#stress-test) to compare four outcomes for the same rent, tax and savings plan. The baseline receives 1,000 dUSDC and pays 300 to rent, 250 to tax and 150 to savings. The receiving wallet keeps 300.

| Scenario | What gets paid | What stays in the wallet |
| --- | --- | --- |
| Income drops to 240 dUSDC | 240 to rent | 0 |
| Approval drops to 200 dUSDC | 150 to savings | 850 |
| Wallet reserve rises to 800 dUSDC | 200 to rent | 800 |

The browser simulation uses the allocation engine in the interactive demo. The Solidity callback tests exercise the same inputs and balances through a local transfer, Reactive request and proxy delivery. Run `forge test --match-test test_stressTest` to reproduce the three constrained cases. [Callback tests](../test/PaydaySplit.t.sol)

## Rehearse your next income

Edit the destinations in the demo and use **Rehearse the next income** to test different income and approval amounts without changing your demo balance or approval. The table compares each destination's amount before limits with its projected payout, including reasons such as insufficient approval, a wallet reserve, or a funded goal.

For example, enter 500 dUSDC of income and a 200 dUSDC approval against the default demo plan. Rent needs 300 and is skipped. Tax receives 125, savings receives 75, and the wallet retains 300. On a connected workspace, the preview checks the saved rule version and reads the estimate at the same block.

## Public testnet evidence

On **2026-11-23**, 1,000 dUSDC arrived on Ethereum Sepolia. Lasna requested a callback for that specific transfer. The callback paid **300 dUSDC** to one fixed destination and left **700 dUSDC** in the receiving wallet. The destination events reference the same origin hash and log index **24**.

[Open the public payout panel](https://louisluo0301-cell.github.io/payday-split/#proof) and select **Verify public receipts**. The browser reads the three historical receipts from public RPCs, decodes the Lasna system callback payload and matches the destination contract’s payout against the ERC-20 transfer. The explorer links remain available when an RPC cannot serve the receipts.

| Stage | Verified transaction |
| --- | --- |
| Sepolia income | [DemoUSDC transfer](https://sepolia.etherscan.io/tx/0x5407766076d2a9131a7fdd622dd15be693e3b3aec9f672399907e51d0d700fd6) |
| Lasna automation | [Reactive callback request](https://lasna.reactscan.net/tx/0x9eaceb9638091341be225bf5dc939a35bacb24b5babb3e035a40cd72ee56fa08) |
| Sepolia payout | [Proxy delivery and actual Split / Retained events](https://sepolia.etherscan.io/tx/0x66913a9758316f8c1f94fe997af744cb97f82905a3e3eeaf55edb1705c6fb21f) |

| Contract | Network | Address |
| --- | --- | --- |
| PaydaySplitReactive | Lasna (5318007) | [`0xFfA5C8A1FD3c45afc0936cD21d12D14a8f513b0c`](https://lasna.reactscan.net/address/0xFfA5C8A1FD3c45afc0936cD21d12D14a8f513b0c) |
| PaydaySplit | Sepolia (11155111) | [`0x2742Df5C6Fac4A7FF8D1d20D7D9bB8f020bF375F`](https://sepolia.etherscan.io/address/0x2742Df5C6Fac4A7FF8D1d20D7D9bB8f020bF375F) |
| DemoUSDC | Sepolia (11155111) | [`0xF08fD050eef4b0d74e81300aeC188B5218157Ff2`](https://sepolia.etherscan.io/address/0xF08fD050eef4b0d74e81300aeC188B5218157Ff2) |
| Official callback proxy | Sepolia (11155111) | [`0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4`](https://sepolia.etherscan.io/address/0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4) |

The public deployment was tested with one bucket and a recipient whose demo-token balance was initialized. The packaged evidence records the initial failed payout as well as the successful run. The latest three-destination walkthrough uses local Anvil and pays **700 dUSDC**, retaining **300 dUSDC**. [Structured public evidence](../deployments/paydaysplit-sepolia-lasna.evidence.json) · [Current deployment compatibility and scope](SECURITY.md#production-launch)

## Reproduce

1. For the wallet-free walkthrough, enter `web`, run `npm ci` followed by `npm run dev`, and open `http://127.0.0.1:5173/?demo=1`. Select **Try a sample income** and run the sample.
2. To exercise the local callback as well, run `pwsh ./script/local-demo.ps1` from the repository root and follow the [local workspace steps](workspace/README.md).
3. Verify the source with `forge test` from the root and `npm test` plus `npm run build` from `web`. The release check passed 114 tracked Foundry tests and 72 frontend tests. Use the [testnet deployment guide](DEPLOY.md) to prepare an independent testnet deployment.

## AI assistance

Codex assisted with implementation and tests for the workspace, wallet onboarding and receipt verification. It also operated the browser for the demo recording and generated the synchronized English narration and subtitles. Foundry and frontend tests, the local Anvil payout receipts and the public explorer receipts were used to verify the work. At runtime, Solidity allocation rules and Reactive event subscriptions determine the payout.
