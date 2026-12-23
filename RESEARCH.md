# Research note: evidence-grounded incremental geometry

## Problem and hypothesis
Sparse, time-inconsistent observations do not uniquely determine physical geometry. A more capable long-horizon agent may coordinate trusted geometry tools, model editable structure, reconcile temporal evidence, and use independent validation to avoid unsupported revisions. This is a research hypothesis, not a benchmark outcome.

## Testbed v0.2: rendered silhouettes and visual hull
The new independent evaluator uses known cameras to render three binary 2D silhouettes of multi-component synthetic objects. It reconstructs voxel occupancy by intersecting only observed constraints and calculates hidden geometry metrics. A fourth diagonal projection is withheld. On 84 designed fixtures, mean voxel IoU rises from 27.60% from a single view to 85.61% from three. Yet 38 of 74 held-out-consistent cases have geometry IoU less than 90%; an invisible interior cavity demonstrates non-uniqueness even with perfect silhouette agreement. A boundary OBJ mesh is generated from six-connected voxel components. No learned model has been run.

## Testbed v0.1
The included simulator isolates one narrow policy: candidate revisions to three scalar extents. There is no image model or neural network. Input measurements are generated from known truth with small noise, deliberately missing and duplicated sources, and adversarial conflicting or correlated error. Inference accepts a significant change only if at least two distinct source identifiers agree within a tolerance; synthetic truth is used only in evaluation. Since provenance identifiers alone cannot establish statistical independence, common bias is a known limitation.

## Pilot extensions
1. Create self-authored scenes of non-sensitive assets with known camera poses and per-component ground truth. Mask and perturb observations, then freeze independent test views.
2. Evaluate classical and learned geometry (with license and hardware checked), manual/heuristic baseline, and publicly available reasoning model plus identical tools. Log failed registrations and abstentions.
3. If approved for GPT-Ada, evaluate it with equivalent inputs, tools, resource budgets and stopping conditions. Do not train on or tune to holdout labels.
4. Report normalized held-out reprojection, surface geometry accuracy, true-change precision/recall, false accepted revisions, coverage, editability of proposed assets, unaffected-region regression, review minutes and runtime/cost. Use paired scenario comparisons and explicit denominators.
5. Keep candidate edits separate and reversible. Use synthetic or explicitly authorized non-sensitive data; do not share private contributors' content or operational facilities data without legal permission.

Potential applications include asset documentation, preservation and reusable 3D content. No industrial partner, safety assessment, commercial deployment, or organization eligibility is inferred from this technical prototype.
