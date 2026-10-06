"""Build shared/research.js (suggested papers + datasets) from 498R_Research_Plan.md and the Papers folder."""
import json, os, re

# Folder that holds 498R_Research_Plan.md and Papers/ (set PLAN_DIR to override).
ROOT = os.environ.get('PLAN_DIR', r'D:\498R')
md = open(os.path.join(ROOT, '498R_Research_Plan.md'), encoding='utf-8').read().splitlines()

local = {}
for folder in os.listdir(os.path.join(ROOT, 'Papers')):
    p = os.path.join(ROOT, 'Papers', folder)
    if not os.path.isdir(p):
        continue
    for f in os.listdir(p):
        m = re.match(r'^(\d+)_', f)
        if m and f.lower().endswith('.pdf'):
            local[int(m.group(1))] = f'Papers/{folder}/{f}'

GROUPS = {'6.1': 'Bangla / Bangladeshi LPR', '6.2': 'Bangladesh vehicle detection', '6.3': 'General LPR (state of the art)', '6.4': 'Model backbones / OCR'}

papers, group = [], None
datasets, in_data = [], False
for line in md:
    h = re.match(r'^### (6\.\d)', line)
    if h:
        group = GROUPS.get(h.group(1))
        continue
    if line.startswith('## 4. Datasets'):
        in_data = True
        continue
    if line.startswith('## ') and not line.startswith('## 4.'):
        in_data = False
    cells = [c.strip() for c in line.strip().strip('|').split('|')] if line.startswith('|') else None
    if not cells or set(line.replace('|', '').strip()) <= set('-: '):
        continue
    if group and len(cells) == 4 and cells[0].isdigit():
        num, year, title, links = cells
        urls = re.findall(r'https?://\S+', links)
        has_code = '[code' in title.lower() or 'github.com' in links
        clean = re.sub(r'\*\*\[[^\]]*\]\*\*', '', title).replace('**', '')
        clean = re.sub(r'\s*\(must read[^)]*\)', '', clean).strip()
        code = next((u for u in urls if 'github.com' in u), '')
        papers.append({
            'ref': f'#{num}', 'num': int(num), 'year': year, 'title': clean, 'group': group,
            'link': urls[0] if urls else '', 'code': code, 'hasCode': has_code, 'local': local.get(int(num), ''),
        })
    elif in_data and len(cells) == 4 and cells[0] != 'Dataset':
        name, size, notes, links = cells
        urls = re.findall(r'https?://\S+', links)
        name = name.replace('**', '').strip()
        if name.lower().startswith('more on roboflow'):
            continue
        datasets.append({'name': name, 'size': size if size != '–' else '', 'notes': notes.replace('**', ''), 'link': urls[0] if urls else ''})

out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shared', 'research.js')
with open(out, 'w', encoding='utf-8') as f:
    f.write('// Suggested papers and datasets, generated from 498R_Research_Plan.md (section 4 and 6).\n')
    f.write('// Members can also add papers and datasets that are not on these lists.\n\n')
    f.write('export const SUGGESTED_PAPERS = ' + json.dumps(papers, ensure_ascii=False, indent=1) + ';\n\n')
    f.write('export const SUGGESTED_DATASETS = ' + json.dumps(datasets, ensure_ascii=False, indent=1) + ';\n')
print(len(papers), 'papers,', len(datasets), 'datasets; local pdfs:', sum(1 for p in papers if p['local']))
for d in datasets:
    print(' -', d['name'], '|', d['link'][:60])
