# Game update review queue

This branch is the staging area for proposed game changes. Keep `main` and its deployed build unchanged until the pull request is reviewed and explicitly merged by the repository owner.

For each change, record the scope, test results, and any remaining limitations. Preserve previously accepted game modes, assets, and functionality; review and test changes before adding them to this branch.

Do not enable auto-merge.

## 2026-12-30 — verified pending vehicle and cache candidates

Base: main `09053f33c2e997c01fad2142a8c75bbbcdcc8241`; review predecessor `44d8a137df14814a53e7a6fd5cc9717f52a50caf`.

- Vehicle: exact previously verified candidate4 replaces active `js/chunk-TIXN6MZX.js` only after the original SHA256 matched `670928cc1288d0522440abe6a1b3cd7af831bfc6b4f2c2f93b13610a038fb42e`. New SHA256 `629604699f78f85cda94a4863f16c4cfc329a53858628c3d610899da72b4e02b`. Steering input multiplier 1.3; dark matte armor/trim corrections, preserve rim material, geometry and existing ability modifiers.
- Cache: exact verified content-addressed service worker, rebased release manifest from current base instead of replacing it with the older 74be9f5 manifest. All 258 declared asset SHA256 hashes verified from actual checkout; media version stays `82288a1e6cfb22fa`, new shell release `pages-46db56e8f233eaf3`. Current audio revisions 35/36, audio manifest, all other media, index entry and modes preserved.
- Node rerun: 15/15 vehicle types, five scenarios each, explicit input multiplier, no-input equality, reverse, drift, and known steering modifiers pass. JS syntax/diff checks pass.
- Actual local Chromium entry: warm migration preserved progress and selected Berkut, 12.03s on cloud test, 0 car network requests; changed vehicle chunk downloaded once. Cold entry 8.14s/1 car request. Auto local entry with actual start button: 8/8 models, 142 batches, GL error 0, no JS errors. Observatory visual route 624 obstacles/13 loaded textures/GL 0; neutral V9 walk 24 rooms/4626 colliders/GL 0, return preserved progress. All test assertions passed.
- Limitations: local software-rendered Chromium and localhost only; these are not user-device FPS or internet timings, no multiplayer/server performance test, no complete cross-mode or audio playback regression matrix. Prior verified browser fixture included cache put failure and stale response rejection. Do not publish or merge without explicit owner review.
