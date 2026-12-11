#!/usr/bin/env python3
# Within one CSA or HCA layer: raw context tokens -> compressed entries stored -> entries scored by the indexer -> entries actually attended.
# Numbers follow the DeepSeek-V4 technical report (arXiv 2606.19348): §2.3.1 (CSA, m = 4, 2m = 8 adjacent tokens merged into one entry, overlapping by half),
# §2.3.2 (HCA, m' = 128, no overlap, no selection), §2.3.3 (each layer also has a sliding window of the most recent n_win = 128 tokens),
# §4.2.1 (V4-Pro: CSA top-k 1024, HCA in the first two layers; V4-Flash: top-k 512, sliding window only in the first two layers).
# Computed "when generating token T"; the incomplete trailing group is ignored (report §3.5.1 says it is held in the state cache).
W = 128
def csa(T, k, m=4):
    stored = T // m
    return dict(stored=stored, scored=stored, attend=min(k, stored) + min(T, W), cover=min(k, stored) * 2 * m)
def hca(T, m=128):
    stored = T // m
    return dict(stored=stored, scored=0, attend=stored + min(T, W), cover=T)
def dsa(T, k=2048):
    return dict(stored=T, scored=T, attend=min(k, T), cover=min(k, T))
for T in (8192, 131072, 1048576):
    print(f'== T = {T:,}')
    for name, r in [('dense, no compression', dict(stored=T, scored=0, attend=T, cover=T)), ('DSA (V3.2, k=2048)', dsa(T)),
                    ('CSA (V4-Pro, k=1024)', csa(T, 1024)), ('CSA (V4-Flash, k=512)', csa(T, 512)), ('HCA', hca(T))]:
        print(f"  {name:<21} stored {r['stored']:>9,}  scored {r['scored']:>9,}  attended {r['attend']:>9,} ({r['attend']/T*100:6.2f}%)  covers at most {r['cover']:>9,} original tokens")
T = 1048576
print(f'\nat 1M, CSA stores {T//4:,} entries; Pro selects 1024 = {1024/(T//4)*100:.2f}%, Flash selects 512 = {512/(T//4)*100:.2f}%')
print(f'at 1M, HCA stores {T//128:,} entries, all attended')
# V4-Pro's layers: the first 61 entries of compress_ratios in the config
cr = [128, 128] + [4 if i % 2 == 0 else 128 for i in range(59)]
print(f'V4-Pro: CSA {cr.count(4)} layers, HCA {cr.count(128)} layers, first 6 layers {cr[:6]}')
