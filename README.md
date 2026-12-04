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
Captions and “Notes on exceptions” appear below the interactive summary. The text
was reviewed section by section with the author on December 4, 2026. Captions
change with the model/view; the exception notes change with the experiment.

The live site is published through GitHub Pages from `main` at
https://albertqin8221.github.io/cognitive-maps-supplement/. Pushing to `main`
updates the published website.

## Files

- `index.html`: page structure, selectors, and four experiment explanations; inline mathematics uses the original TeX expressions, rendered by bundled KaTeX.
- `explanatory-panels/`: twelve supplied explanatory SVGs, including prediction legends.
- `style.css`: layout and appearance, supplementing LaTeX.css.
- `script.js`: selection, clickable regions, and popup interactions.
- `companion-copy.js`: author-reviewed captions and exception notes, including mathematical notation.
- `summary-style.js`: rounded summary cells and borders, scaled to match the prediction squares; original data and cell coordinates are preserved.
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

Update the four `explanation-figure_*` sections in `index.html`. The explanatory SVGs originated in `Extra SI figure panels/Final SI panels (Figs 2–5)`.
Their presentation now includes the approved SI spacing/alignment changes and
rounded prediction squares. Activation-tensor shapes and scientific predictions
are unchanged. All panels retain their legends. They are independent of the Della
export, so refreshing data does not replace them.

The preserved sources and reproducible prediction-panel builder live alongside
the SI figures in `../../Supplementary figure layouts/code/`. Run
`build_website_prediction_panels.py` there to regenerate the website panels.
`prediction_square_style.py` is shared with the SI figure builder; website summary
style is applied by `summary-style.js` at display time. Keep its border/radius
constants synchronized with the prediction-panel builder.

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
