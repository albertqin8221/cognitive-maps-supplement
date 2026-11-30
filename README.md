# Cognitive Maps — Interactive Supplementary Figures

Interactive supplementary figures for *Cognitive Maps in Large Language Models*.

## View locally

Open `index.html` in a browser. No server, installation, or internet connection
is required to view the figures. The LaTeX.css credit links to an external site.

Select an experiment and model. Gemma-3-27B is selected by default.
Choose **All models — summary** to view the tasks-by-models summary and open
multiple detailed plots for a selected cell. Pruning trajectories are available
in the Fig. 5 all-models summary popups.

Experiment descriptions and figure captions are currently placeholders.
Uploading this repository does not publish a website; GitHub Pages is not enabled
as part of this project setup.

## Files

- `index.html`: page structure and selectors.
- `style.css`: layout and appearance, supplementing LaTeX.css.
- `script.js`: selection, clickable regions, and popup interactions.
- `assets/`: original Della SVGs, manifests, and export README.
- `data.js` and `data/`: generated navigation data and summary loaders.
- `display/`: generated presentation copies with shortened Mosaic legends.
- `asset-checksums.json`: SHA-256 checksums of the original SVG assets.
- `build_assets.py`: prepares website assets from a Della export ZIP.
- `vendor/`: LaTeX.css, its bundled fonts, and its license.

## Refresh the figures

Keep a copy of the Della export ZIP outside this repository, then run:

```sh
python3 build_assets.py /path/to/website-export.zip
```

The preparation script validates the archive and cell references, preserves
original SVGs, and regenerates the browser files. It does not recalculate any
scientific scores. The current source export is `website-svg-2026-11-30.zip`.

Website presentation choices intentionally override some export README guidance:
clickable regions say “Open detailed plot”; pruning trajectories appear only in
all-models summary popups; and role-swap response legends display “Mosaic”.
The original export files and scientific values remain intact.

Review the updated site before committing and pushing changes with Git.
