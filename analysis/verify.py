"""Run from any folder with Python 3 and Pillow. No Earth Engine credentials required."""
import csv
from collections import Counter
from pathlib import Path
from PIL import Image

data = Path(__file__).resolve().parents[1] / 'data'
def read(path):
    with (data / path).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))

stats = read('08_dNBR_RBR_Comparison.csv')
assert [r['Scenario'] for r in stats] == ['baseline','median_dNBR','median_RBR','dates_dNBR','dates_RBR']
codes = ['Unclassified','Low','Moderate_Low','Moderate_High','High']
rasters = {}
for k,row in zip('ABCD',stats[1:]):
    path, = (data/'Map06/Data').glob('Map06_'+k+'_*.tif')
    with Image.open(path) as im:
        assert im.size == (1368,1707) and im.mode == 'L'
        assert im.tag_v2[33550][:2] == (20,20)
        assert im.tag_v2[33922][3:5] == (740460,4243520)
        assert 32634 in im.tag_v2[34735]
        raw = im.tobytes()
    valid = raw.translate(None,bytes([255]))
    mask = raw.translate(bytes([1]*255+[0]))
    if k == 'A':
        baseline_mask = mask
    assert mask == baseline_mask
    assert len(valid) == int(float(row['Total_Pixels'])) == 255559
    rasters[k] = valid
    counts = Counter(valid)
    for i,name in enumerate(codes):
        assert counts[i] == int(float(row[name+'_Pixels']))
        assert abs(100*counts[i]/len(valid)-float(row[name+'_Percent'])) < 1e-8
    print(k,'high severity %.2f%%' % (100*counts[4]/len(valid)))
table = read('Map06/Transitions.csv')
assert len(table)==100
for x,y in ['AB','CD','AC','BD']:
    pairs = Counter(zip(rasters[x],rasters[y]))
    entries = {(int(r['From_class']),int(r['To_class'])):int(r['Pixels'])
               for r in table if r['From']==x and r['To']==y}
    assert len(entries)==25 and all(pairs[k]==v for k,v in entries.items())
    if x+y in ('AB','CD'):
        print(x,y,'high to moderate-high %.2f%%' % (100*pairs[4,3]/rasters[x].count(4)))
for r in read('07_Sensitivity_Analysis.csv'):
    gain = float(r['Recovery_2026_Percent'])-float(r['Recovery_2025_Percent'])
    print('NDVI loss threshold',r['Threshold'],'gain %.2f percentage points'%gain)
print('All checks passed.')
