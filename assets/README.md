# Website figure handoff

This bundle contains 3,110 SVG figures for Figures 2–5: 52 summaries and
3,058 detail plots, covering 11 models and 14 relational reasoning settings.
Build a website mockup supporting **both summary approaches** below. Use these
existing figures and manifest selections; do not infer new scientific results.
No Python, model weights, raw results, or Della filesystem access is needed.

## Files and navigation

- `summaries/manifest.json`: summary assets and clickable cell metadata.
- `details/manifest.json`: response plots and erasure diagnostics.
- All `asset.paths.svg` paths are relative to this bundle's root, not to the
  manifest's directory. `results_root` is provenance only; it is not bundled.
- Preserve the ordering in the manifests' `models` and `tasks` arrays. Models
  are grouped Gemma, Llama, Qwen, with decreasing size within each family.

The summary layouts are:

| Layout (`asset.kind`) | Rows | Columns | Use |
| --- | --- | --- | --- |
| `tasks_by_queries` | Tasks | Queries and conditions | One per model and experiment |
| `models_by_queries` | Models | Queries and conditions | Family trees, one per experiment |
| `tasks_by_models` | Tasks | Models | Scalar hypothesis consistency, one per experiment |

For a query-summary cell, look up `cell.detail_id` in the detail manifest's
`assets[].id` to open its response plot. Control and intervention cells can
lead to the same comparison plot. For scalar cells, collect detail assets whose
IDs start with `cell.detail_group + '/'`; this also includes Fig. 5 diagnostics.
For query-level Fig. 5 navigation, additionally offer diagnostics with the same
`figure`, `model`, and `task`: `erasure_curve`, `erasure_curve_zoom`, and
`remaining_keys_values`. Do not add numerical component scores to the detail view.

Use `cell.svg_id` to attach interactions to groups in an inline SVG. IDs repeat
between files: scope DOM lookups to each SVG, or prefix IDs and their internal
references when embedding several SVGs. An HTML `<img>` does not expose its
internal SVG elements for click handlers. Use the manifest wording for tooltips
and accessible labels. A local HTTP server is sufficient for fetching manifests;
opening an HTML file directly may block these fetches.

## Meaning of the figures

Query-summary colors encode Yes/No/Unknown response fractions. Each trial selects
the maximum Y/N/U logit, with exact ties split equally. Unknown responses are
distinct from omitted cells, which have slashes. Missing query slots lack a
`detail_id`; scalar omissions have `omitted: true` and a null score. Do not turn
either into zero scores or clickable results.

Scalar plots show **hypothesis consistency**: agreement with the approved expected
answers, not general benchmark accuracy. Average trial agreement within each
query, then weight scored queries equally within a component. The embedded
`specification` gives exact queries, conditions, expected answers, exclusions,
and component weights. Query IDs are task-specific; `display_slot` identifies
their alignment under the symbolic headings. Do not equate queries by ID alone.

Fig. 5 has two equally weighted components: *Informational bottlenecks* and
*Name-to-symbol editing*. The former displays control, keys-first, and values-first
conditions and scores keys-first responses. The latter compares unedited and
A-key-edited mosaics, not sparse mosaics. Editing legends report edited keys over
all context-token × layer × KV-head key sites; values are excluded from this count.
Use the supplied editing counts rather than recomputing them in the frontend.

Fig. 2 marks both biology rows with `*` for semantically equivalent replacement
queries. Fig. 3 does the same and marks both equality rows with `†` for uninformative
queries; their scalar scores are omitted. Figures 4–5 have no task markers.
Task-specific exceptions remain recorded in the specification.

All SVG text is outlined to preserve fonts and spacing across viewers. It scales
as vector artwork but cannot be selected as text. Preserve the SVG viewBox and
aspect ratio. Some diagnostic artwork may contain embedded image data; no external
fonts or images are required.

## Eight SI summaries

| Experiment | Gemma-27B × all tasks | Family trees × all models |
| --- | --- | --- |
| Fig. 2 | [SVG](summaries/figure_2/tasks_by_queries/gemma-27b.svg) | [SVG](summaries/figure_2/models_by_queries/ABC_family_tree_yes_no.svg) |
| Fig. 3 | [SVG](summaries/figure_3/tasks_by_queries/gemma-27b.svg) | [SVG](summaries/figure_3/models_by_queries/ABC_family_tree_yes_no.svg) |
| Fig. 4 | [SVG](summaries/figure_4/tasks_by_queries/gemma-27b.svg) | [SVG](summaries/figure_4/models_by_queries/ABC_family_tree_yes_no.svg) |
| Fig. 5 | [SVG](summaries/figure_5/tasks_by_queries/gemma-27b.svg) | [SVG](summaries/figure_5/models_by_queries/ABC_family_tree_yes_no.svg) |

The alternative scalar summaries are `summaries/figure_N/tasks_by_models.svg`
for N = 2, 3, 4, 5. The website layout, explanatory prose, and publication hosting
remain to be designed; these figures are the assets for that work.

## Revised export (2026-11-30)

Entity symbols in response-plot titles use single guillemets. Fig. 5 informational
bottleneck series are centered at −0.2, 0, and +0.2 category units (Control,
Keys-first, Values-first), with ±0.075 jitter. Color-only summary cells measure
17.28 × 17.28 SVG units across experiments and layouts. Typography retains the
Fig. 2 reference sizes; no website display reduction is baked into these files.
