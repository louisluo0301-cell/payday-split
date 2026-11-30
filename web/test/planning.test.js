import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseUnits} from 'ethers';
import {Window} from 'happy-dom';
import {readFile} from 'node:fs/promises';
import {createPlanning} from '../src/planning.js';

test('restored goal drafts survive live bucket ID adoption without importing paid progress', async () => {
  const window=new Window();
  globalThis.document=window.document;
  document.write(await readFile(new URL('../index.html', import.meta.url), 'utf8'));
  const $=s=>document.querySelector(s);
  const token='0x0000000000000000000000000000000000000001';
  const bucket={payee:'0x0000000000000000000000000000000000000002',label:'Savings',fixed:'0',bps:'20',active:true};
  let chainVersion = 2n;
  const state={demoMode:false,account:'0x0000000000000000000000000000000000000003',signer:{},decimals:6,symbol:'USDC',buckets:[],dirty:false,ruleVersion:1,samplePaycheck:'1000',cycleConfig:{anchor:0,duration:0,revision:0},
    split:{bucketGoals:async()=>({target:0n,paid:0n,cycle:0n}),previewExecution:async()=>[[150_000_000n],850_000_000n,0n],
      ruleVersion: async (_account, _token, at) => { assert.equal(at.blockTag, '0x10'); return chainVersion; }}};
  let planner;
  planner=createPlanning({state,deployment:{token},chainId:31337,$,toast:()=>{},
    bucketFromEditor:b=>({payee:b.payee,fixedAmount:parseUnits(b.fixed,6),bps:Math.round(Number(b.bps)*100),active:b.active}),
    writeBudget:()=>{},writePolicy:()=>{},renderBuckets:()=>planner.sync(),updateSummary:()=>{}});
  try {
    planner.wire();
    $('#plan-json').value=JSON.stringify({schema:'paydaysplit.plan',version:1,chainId:31337,token,decimals:6,buckets:[bucket],
      policy:{reserve:'0',maxPerRun:'0',dailyLimit:'0',minIncome:'0',validUntil:'0',paused:false},goalTargets:['75']});
    $('#plan-import').click();
    assert.equal($('[data-goal="0"]').value,'75');
    // Freshly saved rules return a chain identity and normalized base-unit formatting.
    state.dirty=false;state.ruleVersion=2;
    state.buckets=[{...bucket,id:'12',identityPayee:bucket.payee,fixed:'0.0'}];
    planner.sync();await planner.load();
    assert.equal($('[data-goal="0"]').value,'75');
    assert.match($('.goal-progress').textContent,/0\.0 \/ 0\.0/);
    assert.equal(planner.getGoals()[0].paid,0n);
    await planner.preview({ blockTag: '0x10' });
    assert.equal($('#execution-table').hidden, false);
    assert.match($('#execution-rows').textContent, /SavingsReduced · Adjusted by current onchain state/);
    chainVersion = 3n;
    await planner.preview({ blockTag: '0x10' });
    assert.equal($('#execution-table').hidden, true);
    assert.match($('#execution-result').textContent, /no longer matches your saved plan/);
    // Replacing the payee is a new identity and must discard the old target draft.
    state.buckets[0].payee='0x0000000000000000000000000000000000000004';
    planner.sync();
    assert.equal($('[data-goal="0"]').value,'0.0');
  } finally {await window.happyDOM.abort();window.close();}
});
