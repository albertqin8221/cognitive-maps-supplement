# Cognitive Maps — Interactive Supplementary Figures

Interactive supplementary figures for *Cognitive Maps in Large Language Models*.

## View locally

Open `index.html` in a browser. No server, installation, or internet connection
is required to view the figures. The LaTeX.css credit links to an external site.

Select an experiment and model. Gemma-3-27B is selected by default.
Choose **All models — summary** to view the tasks-by-models summary and open
multiple detailed plots for a selected cell. Pruning trajectories are available
in the Fig. 5 all-models summary popups.

Explanations and diagrams precede the model selector for each experiment.
Task-specific notes remain below the interactive summary. The explanatory text
comes from the December 1, 2026 lab notebook draft, with the original wording preserved and
the viewing instructions approved separately by the author.

The live site is published through GitHub Pages from `main` at
https://albertqin8221.github.io/cognitive-maps-supplement/. Pushing to `main`
updates the published website.

## Files

- `index.html`: page structure, selectors, and four experiment explanations; inline mathematics uses the original TeX expressions, rendered by bundled KaTeX.
- `explanatory-panels/`: twelve supplied explanatory SVGs, including prediction legends.
- `style.css`: layout and appearance, supplementing LaTeX.css.
- `script.js`: selection, clickable regions, and popup interactions.
- `assets/`: original Della SVGs, manifests, and export README.
- `data.js` and `data/`: generated navigation data and summary loaders.
- `display/`: generated presentation copies with shortened Mosaic legends.
- `asset-checksums.json`: SHA-256 checksums of the original SVG assets.
- `build_assets.py`: prepares website assets from a Della export ZIP.
- `vendor/`: LaTeX.css and KaTeX 0.19.1, their bundled fonts and licenses.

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

## Edit the explanations

Update the four `explanation-figure_*` sections in `index.html`. SVGs are copied
from `Extra SI figure panels/Final SI panels (Figs 2–5)` with the “No” legend labels moved three SVG units left. Other
geometry is unchanged. They are independent of the Della export, so refreshing data does not
replace them. Use the panels with legends, not the alternative in `Temporary`.

All explanatory images use one reference scale, set in `style.css`, with image
width proportional to SVG viewBox width / 413.625, multiplied by 0.8. This preserves consistent
tensor cells, prediction squares, legends and text across experiments. On narrow
screens, diagrams scroll horizontally. When replacing a panel, update its width
ratio and aspect ratio in `index.html` if its viewBox changes.

Selection changes retain the existing view until the replacement summary,
explanatory images and page fonts are ready; obsolete requests cannot overwrite
the latest selection. Loading feedback is delayed to avoid flashes on fast loads.

Summary “No” legend labels are shifted three SVG units left at display time;
the source SVGs and their scientific data remain unchanged.
