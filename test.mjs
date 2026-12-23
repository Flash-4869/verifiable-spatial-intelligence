import assert from 'node:assert/strict';
import {fixture,infer,runBenchmark} from './dist/engine.mjs';
for(let seed=101;seed<113;seed++){
  const clean=fixture(seed,'clean');
  assert.equal(infer(clean.base,clean.observations).decisions[clean.changedAxis].action,'revise');
  for(const mode of ['sparse','duplicate','conflict']){
    const c=fixture(seed,mode),r=infer(c.base,c.observations);
    assert.equal(r.decisions[c.changedAxis].action,'abstain');
    assert.equal(r.candidate[c.changedAxis],c.base[c.changedAxis]);
  }
  const unchanged=fixture(seed,'unchanged');
  assert.deepEqual(infer(unchanged.base,unchanged.observations).candidate,unchanged.base);
}
const report=runBenchmark();
assert.equal(report.results.naive.cases,84);
assert.equal(report.results.conservative.axes,252);
assert.ok(report.results.conservative.wrongRevisions<report.results.naive.wrongRevisions);
assert.ok(report.byMode.bias.conservative.wrongRevisions>0,'Must not hide correlated bias limitation');
assert.deepEqual(runBenchmark(),report);
console.log('PASS: 12 seeds × clean, sparse, duplicate, conflict and unchanged; deterministic benchmark; correlated-bias limitation.');
