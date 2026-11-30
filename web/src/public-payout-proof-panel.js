import { formatUnits } from 'ethers';
import evidence from '../../deployments/paydaysplit-sepolia-lasna.evidence.json';
import { readPublishedPayout, verifyPublishedPayout } from './public-payout-proof.js';

const amounts = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });
const display = amount => amounts.format(formatUnits(amount, 6));

export function wirePublicPayoutProof(panel) {
  const button = panel.querySelector('#proof-verify');
  const status = panel.querySelector('#proof-verify-status');
  const show = (text, state) => {
    status.dataset.state = state;
    status.textContent = text;
  };
  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    show('Reading the three historical transaction receipts from public Sepolia and Lasna RPCs…', 'pending');
    try {
      const receipts = await readPublishedPayout(evidence);
      try {
        const { index, income, paid, retained } = verifyPublishedPayout(receipts, evidence);
        show(`Public receipts matched. Log ${index} carries ${display(income)} dUSDC into the Lasna request. The Sepolia callback transferred ${display(paid)} dUSDC to the destination and recorded ${display(retained)} dUSDC retained.`, 'verified');
      } catch {
        show('The returned receipts did not match the published payout. Open the explorer links to inspect the mismatch.', 'error');
      }
    } catch (error) {
      show(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });
}
