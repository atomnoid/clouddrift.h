"""Build a private ZIP for testing the uploader in a sandbox Supabase project."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
output = root / 'test-results' / 'sandbox-source-archive.zip'
output.parent.mkdir(exist_ok=True)
projects = ['orbital-glass', 'tidal-mesh', 'chroma-loop', 'ghost-frequency']
with ZipFile(output, 'w', ZIP_DEFLATED) as bundle:
    bundle.writestr('INDEX.md', '# Source Archive sandbox fixture\n\n' + '\n'.join(f'- {slug}' for slug in projects))
    bundle.writestr('LICENSE.md', 'Synthetic fixture for storefront QA. Replace with approved source and asset terms before launch.\n')
    for slug in projects:
        bundle.writestr(f'{slug}/README.md', 'Install Python 3.13, NumPy, and Pillow. Run python render.py.\n')
        bundle.write(root / 'scripts' / 'render-art.py', f'{slug}/render.py')
print(output)
