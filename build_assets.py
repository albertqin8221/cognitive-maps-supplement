"""Prepare a static website from the Della ZIP; no scientific scores are recomputed.

Run: python3 build_assets.py /path/to/export.zip
The SVG originals and manifests are preserved under assets/. Small JavaScript
wrappers allow the site to load summaries even when index.html is opened locally.
"""
from pathlib import Path, PurePosixPath
import hashlib
import copy
import re
import json
import sys
import zipfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent



def simplify_mosaic_legends(details, dimensions):
    """Create display copies with the short legend; preserve every source SVG."""
    svg_ns = 'http://www.w3.org/2000/svg'
    xlink_ns = 'http://www.w3.org/1999/xlink'
    ns = {'s': svg_ns}
    href = '{' + xlink_ns + '}href'
    ET.register_namespace('', svg_ns)
    ET.register_namespace('xlink', xlink_ns)

    def read(path):
        return ET.parse(path, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True))).getroot()

    def label_group(tree, label):
        legend = tree.find('.//s:g[@id="legend_1"]', ns)
        if legend is None:
            return None
        for group in legend.findall('.//s:g', ns):
            try:
                text = ''.join(chr(int(use.get(href).rsplit('-', 1)[1], 16))
                               for use in group.findall('s:use', ns))
            except (ValueError, TypeError, IndexError):
                continue
            if text == label:
                return group
        return None

    def text_x(group):
        return float(re.search(r'translate\(([-\d.]+)', group.attrib['transform']).group(1))

    reference = read(ROOT / 'assets/details/figure_2/gemma-27b/ABC_family_tree_yes_no/separability/Q1.svg')
    mosaic = label_group(reference, 'Mosaic')
    assert mosaic is not None
    reference_width = float(reference.attrib['viewBox'].split()[2])
    right_extent = reference_width - text_x(mosaic)
    definitions = {element.get('id'): element for element in reference.iter() if element.get('id')}
    updated = 0
    for asset in details['assets']:
        if asset.get('component') != 'role_swap' or asset['kind'] != 'responses':
            continue
        tree = read(ROOT / 'assets' / asset['paths']['svg'])
        group = label_group(tree, 'Role-swapped mosaic')
        if group is None:  # Future exports may already use the short legend.
            continue
        existing = {element.get('id') for element in tree.iter() if element.get('id')}
        defs = group.find('s:defs', ns)
        if defs is None:
            defs = ET.SubElement(group, '{' + svg_ns + '}defs')
        for use in group.findall('s:use', ns):
            group.remove(use)
        for use in mosaic.findall('s:use', ns):
            glyph_id = use.attrib[href][1:]
            if glyph_id not in existing:
                defs.append(copy.deepcopy(definitions[glyph_id]))
                existing.add(glyph_id)
            group.append(copy.deepcopy(use))
        for element in tree.iter():
            if element.tag is ET.Comment and element.text.strip() == 'Role-swapped mosaic':
                element.text = ' Mosaic '
        width = text_x(group) + right_extent
        viewbox = tree.attrib['viewBox'].split()
        viewbox[2] = format(width, '.6f')
        tree.set('viewBox', ' '.join(viewbox))
        tree.set('width', format(width, '.6f') + 'pt')
        asset['display_path'] = 'display/' + asset['paths']['svg']
        path = ROOT / asset['display_path']
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(ET.tostring(tree, encoding='utf-8', xml_declaration=True))
        dimensions[asset['id']]['width'] = width
        updated += 1
    print(f'Prepared {updated} display copies with the Mosaic legend; source SVGs unchanged.')


def build(archive):
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None, 'The ZIP failed its integrity check.'
        prefix = next(n for n in z.namelist() if n.endswith('summaries/manifest.json'))[:-len('summaries/manifest.json')]
        summaries = json.loads(z.read(prefix + 'summaries/manifest.json'))
        details = json.loads(z.read(prefix + 'details/manifest.json'))
        assert summaries['models'] == details['models']
        assert summaries['tasks'] == details['tasks']
        assert summaries['specification'] == details['specification']
        detail_ids = {a['id'] for a in details['assets']}
        assert len(detail_ids) == len(details['assets'])
        source_hashes = {}
        dimensions = {}
        for manifest in [summaries, details]:
            for asset in manifest['assets']:
                relative = asset['paths']['svg']
                assert not PurePosixPath(relative).is_absolute() and '..' not in PurePosixPath(relative).parts
                content = z.read(prefix + relative)
                svg = ET.fromstring(content)
                _, _, width, height = map(float, svg.attrib['viewBox'].split())
                dimensions[asset['id']] = dict(width=width, height=height)
                destination = ROOT / 'assets' / relative
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(content)
                source_hashes[relative] = hashlib.sha256(content).hexdigest()
                if 'cells' in asset:
                    ids = [e.get('id') for e in svg.iter() if e.get('id')]
                    for cell in asset['cells']:
                        assert ids.count(cell['svg_id']) == 1
                        if cell.get('detail_id'):
                            assert cell['detail_id'] in detail_ids
                    wrapper = ROOT / 'data' / (asset['id'] + '.js')
                    wrapper.parent.mkdir(parents=True, exist_ok=True)
                    wrapper.write_text('window.registerSummary(' + json.dumps(asset['id']) + ', ' +
                                       json.dumps(content.decode('utf-8')) + ');\n')
        for relative in ['README.md', 'summaries/manifest.json', 'details/manifest.json']:
            (ROOT / 'assets' / relative).write_bytes(z.read(prefix + relative))

    simplify_mosaic_legends(details, dimensions)

    tasks = {}
    omissions = {}
    for component, config in summaries['specification']['components'].items():
        for task, specification in config['tasks'].items():
            tasks[task] = specification['label']
            if specification.get('scalar_omission_reason'):
                omissions[component + '/' + task] = specification['scalar_omission_reason']
    compact_summaries = [{k: a[k] for k in ['id', 'kind', 'figure', 'model', 'cells'] if k in a}
                         for a in summaries['assets'] if a['kind'] in ['tasks_by_queries', 'tasks_by_models']]
    data = dict(models=summaries['models'], tasks=summaries['tasks'], taskLabels=tasks,
                omissions=omissions, summaries=compact_summaries, details=details['assets'], dimensions=dimensions)
    (ROOT / 'data.js').write_text('// Generated by build_assets.py; values come directly from the export.\n' +
                                'window.websiteData = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    (ROOT / 'asset-checksums.json').write_text(json.dumps(source_hashes, indent=2) + '\n')
    print(f'Prepared {len(source_hashes)} original SVGs, {len(compact_summaries)} selectable summaries, and {len(details["assets"])} details.')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
