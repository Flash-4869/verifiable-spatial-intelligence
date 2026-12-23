import assert from 'node:assert/strict';
import {makeScene,project,reconstruct,assess,benchmark,exportObj,components} from './dist/reconstruction.mjs';
for(let seed=101;seed<113;seed++){
 const s=makeScene(seed,'separated'),one=assess(s,[s.views[0]]),all=assess(s,s.views);
 assert.equal(all.voxelMetric.iou,1);
 assert.equal(all.components,2);
 assert.ok(one.voxelMetric.iou<all.voxelMetric.iou);
 assert.equal(one.status,'insufficient');
 const hollow=makeScene(seed,'cavity'),h=assess(hollow,hollow.views);
 assert.equal(h.holdout.iou,1,'a cavity may be invisible to all silhouette views');
 assert.ok(h.voxelMetric.iou<.9,'must show hidden cavity ambiguity');
 assert.equal(h.status,'consistent','held-out consistency is not geometry certification');
 const occ=makeScene(seed,'occluded');
 assert.ok(occ.views[0].valid.some(v=>v===0));
 const corrupted=makeScene(seed,'corrupted'),cr=assess(corrupted,corrupted.views);
 assert.ok(cr.voxelMetric.recall<1);
 const mesh=exportObj(all.candidate);assert.match(mesh,/^g component_1$/m);assert.match(mesh,/^g component_2$/m);
 assert.ok(!mesh.includes('NaN'));
}
const r=benchmark();assert.equal(r.results.threeViews.cases,84);assert.ok(r.results.threeViews.macroIoU>r.results.singleView.macroIoU);
assert.ok(r.results.threeViews.consistentButIoUBelow90>0);assert.deepEqual(benchmark(),r);
console.log('PASS: exact separated objects, hidden cavity ambiguity, known masks, corrupted recall, two-component OBJ, deterministic 84-fixture benchmark');
