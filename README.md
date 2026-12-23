# Verifiable Spatial Intelligence (VSI)

**Research project proposal · prototype v0.2 · December 2026**

An evidence-grounded spatial asset revision workflow, intended as a foundation for research into editable, continuously updated digital twins. The proposed long-term challenge is to combine uncertain visual evidence, geometric tools, temporal reasoning, editable scene generation and independent verification.

This repository contains **two runnable synthetic proofs of concept**, not a trained AI model, a photogrammetry pipeline, or a deployed industrial twin. No organization, enterprise partner, customer, GPT-Ada access or real-world accuracy is claimed.

## Run locally

Requirements: Node.js 20+ for the evaluator and tests; Python 3 for a static file server. No dependencies or API key.

    npm test
    npm run benchmark
    npm run benchmark:3d
    python3 -m http.server 8080 --directory dist

Open http://localhost:8080 in a modern browser. The lab is fully local to the browser. Select a regime, vary the seed or disable observations; inspect the suggested change, retain or abstain decisions; explicitly approve a supported candidate in the demo; reveal synthetic truth and download its evidence record. Approving a candidate changes only the local demo state.

The webpage and CLI use the exact same deterministic evaluators, `dist/engine.mjs` and `dist/reconstruction.mjs`. Both benchmark JSON files are generated, not hand-authored.

    node bench.mjs > benchmark-results.json
    cmp benchmark-results.json dist/benchmark-results.json
    node reconstruct-bench.mjs > reconstruction-results.json
    cmp reconstruction-results.json dist/reconstruction-results.json

## NEW: multi-view reconstruction (v0.2)

Three known orthographic cameras render binary silhouette images from synthetic 3D occupancy. The reconstructor receives those input images and camera mappings only, intersects the visual constraints in a 22 × 16 × 12 voxel lattice, extracts connected components, and exports a boundary mesh as OBJ. A separate diagonal image is **withheld from reconstruction** and used for diagnosis. Synthetic hidden 3D occupancy provides independent geometry truth for evaluation.

Seven regimes × 12 fixed seeds (84 fixtures): separated objects, aligned objects, concavities, hollow interiors, known occlusions, corrupted images, and stale time-version observations. Unknown pixels are not treated as known background.

| Metric | One silhouette | Three silhouettes |
|---|---:|---:|
| Macro voxel IoU | 27.60% | 85.61% |
| Macro precision | 28.07% | 92.37% |
| Macro recall | 95.35% | 93.24% |
| 3-view held-out image IoU ≥90% | Not reviewed | 74/84 |
| Among held-out-consistent cases, actual voxel IoU <90% | Not applicable | 38/74 |

This is a **counterexample study**, not only a favorable demo. More views improve occupancy precision but cannot reveal all hidden volume; 38/74 held-out-consistent cases still had geometry IoU below 90%. Correct 2D rendering is not a certificate of 3D geometry. Connected components do not equal semantic objects. Camera calibration, RGB scene inference and adaptive view selection are future work.

### Evidence-revision policy (v0.1) — what is actually tested

Synthetic orthographic observations expose the two dimensions visible in each projection of a parametric box. The fixture generator provides known baseline dimensions, simulated physical change and withheld ground truth. This deliberately avoids pretending that a model has inferred camera pose from pixels. The simple candidate policy requires two distinct provenance identifiers, measurement spread at most 0.16 synthetic units, and a material change of at least 0.20 units. Otherwise it records why it abstains or retains the baseline. Correlated errors across apparently independent sources can still deceive this rule.

Seven designed regimes (independent agreement, sparse, conflict, duplicate, corrupted, correlated bias, unchanged), twelve deterministic seeds each: **84 fixtures, 252 dimension decisions**.

| Metric | First available measurement | Two-source agreement |
|---|---:|---:|
| Proposed revisions | 80 | 32 |
| Incorrect proposed revisions | 32 | 8 |
| Revision precision | 60.0% (48/80) | 75.0% (24/32) |
| Change recall | 66.7% (48/72) | 33.3% (24/72) |
| Decision coverage | 90.5% (228/252) | 61.9% (156/252) |
| Mean absolute dimension error, in synthetic units | 0.239 | 0.229 |

This experiment demonstrates a trade-off: rejection reduces incorrect proposals while rejecting or missing legitimate updates. The deliberately correlated-bias regime still produces wrong revisions. These results are for this constructed fixture set; they are **not** real-world reconstruction, industrial performance, a statistically representative dataset or results for GPT-Ada/Astra.

## Research direction

The proposed next step is a versioned benchmark of general, non-sensitive scenes: known cameras and geometry in synthetic scenes, plus appropriately licensed real imagery and held-out observations. Compare established geometry methods, GPT-6.3 Astra and GPT-Ada only if legitimate access is granted. Record geometry quality, change recall/precision, abstention, object editability, untouched-region regression and manual review effort. Freeze data and tool budgets before comparing. Do not assert prior results or resource commitments.

Related research: [COLMAP](https://colmap.github.io/tutorial), [DUSt3R](https://arxiv.org/abs/2312.14132), [VGGT](https://arxiv.org/abs/2503.11651), [NIST digital twins](https://www.nist.gov/programs-projects/digital-twins-advanced-manufacturing).

A real but separate earlier prototype is documented in [Datong Yizhong Online](https://github.com/Flash-4869/datong-yizhong-online/blob/main/README.md). This project's source, assets and fixtures are independent. No private photos, student records, building plans, access credentials or production data are included. All synthetic visuals are code-generated.

## Repository structure

- `dist/index.html`, `style.css`, `app.mjs`: static research portfolio and interactive lab
- `dist/engine.mjs`: deterministic fixture generator, inference policies and scorer
- `dist/reconstruction.mjs`, `dist/recon-ui.mjs`: synthetic rendered silhouettes, visual hull reconstruction, withheld-view evaluation and OBJ export
- `reconstruct-bench.mjs`, `reconstruct-test.mjs`: 3D benchmark and automated checks
- `reconstruction-results.json`, `dist/reconstruction-results.json`: generated 3D benchmark output
- `DEPLOYMENT.md`: static deployment and custom domain setup (no domain has been assumed or registered)
- `bench.mjs`, `test.mjs`: dependency-free CLI report and regression checks
- `benchmark-results.json`, `dist/benchmark-results.json`: reproducible generated benchmark
- `RESEARCH.md`: concise research plan and explicit limitations

Licensing and public release on behalf of the project owner are pending a decision. Do not upload private or third-party artifacts. Review and choose actual applicable license terms before making a public repository.
