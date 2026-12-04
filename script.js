// Render the notebook's original TeX expressions using bundled math fonts.
for (const element of document.querySelectorAll('.math')) {
  katex.render(element.dataset.tex, element, { throwOnError: true });
}

// Browser-only navigation. The manifests determine which plots belong to each
// cell; display slots (not task-specific query IDs) determine gallery positions.
const data = window.websiteData;
const summaries = new Map(data.summaries.map(asset => [asset.id, asset]));
const detailAssets = new Map(data.details.map(asset => [asset.id, asset]));
// All response plots have the same native axes and font sizes. Use one
// reference width for every experiment/model so longer legends do not shrink
// their plotting areas. The widest response SVG fits the existing popup slot.
const responseReferenceWidth = Math.max(...data.details
  .filter(asset => asset.kind === 'responses')
  .map(asset => data.dimensions[asset.id].width));
const detailGroups = new Map();
for (const asset of data.details) {
  const group = asset.id.split('/').slice(0, 3).join('/');
  if (!detailGroups.has(group)) detailGroups.set(group, []);
  detailGroups.get(group).push(asset);
}
const experiment = document.querySelector('#experiment');
const model = document.querySelector('#model');
const canvas = document.querySelector('#summary-canvas');
const status = document.querySelector('#summary-status');
const dialog = document.querySelector('#plot-dialog');
const content = document.querySelector('#dialog-content');
const modelLabels = new Map(Array.from(model.options, option => [option.value, option.textContent]));
const svgNamespace = 'http://www.w3.org/2000/svg';
const explanations = Array.from(document.querySelectorAll('.explanation'));
const explanationLoads = new Map();
function prepareExplanation(figure) {
  if (!explanationLoads.has(figure)) {
    const section = document.querySelector('#explanation-' + figure);
    const promise = Promise.all(Array.from(section.querySelectorAll('img'), image => image.decode()));
    explanationLoads.set(figure, promise);
    promise.catch(() => explanationLoads.delete(figure));
  }
  return explanationLoads.get(figure);
}
let summaryRequest = 0;
let plotRequest = 0;
let selectedTrigger = null;
let pendingTrigger = null;
let restoreFocus = true;
let centeredPopup = false;

// Load only the selected summary. Script wrappers also work with file:// URLs,
// so readers can open index.html directly, without a server or installation.
const summarySources = new Map();
const summaryLoads = new Map();
window.registerSummary = (id, source) => summarySources.set(id, source);
function loadSummary(id) {
  if (summarySources.has(id)) return Promise.resolve(summarySources.get(id));
  if (summaryLoads.has(id)) return summaryLoads.get(id);
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'data/' + id + '.js';
    script.onload = () => {
      script.remove();
      if (summarySources.has(id)) resolve(summarySources.get(id));
      else reject(new Error('The summary file did not contain a figure.'));
    };
    script.onerror = () => { script.remove(); reject(new Error('The summary file could not be loaded.')); };
    document.head.appendChild(script);
  });
  summaryLoads.set(id, promise);
  promise.catch(() => summaryLoads.delete(id));
  return promise;
}

// Move only the "No" legend label, preserving the exported plot geometry.
// Matplotlib keeps a text comment beside each group of outlined letter paths.
function alignNoLegend(svg) {
  for (const group of svg.querySelectorAll('g')) {
    const isNoLabel = Array.from(group.childNodes).some(node =>
      node.nodeType === Node.COMMENT_NODE && node.nodeValue.trim() === 'No');
    if (isNoLabel) {
      group.setAttribute('transform', 'translate(-3 0) ' + (group.getAttribute('transform') || ''));
    }
  }
}

function labelFor(cell) {
  return data.taskLabels[cell.task] + ' · ' + modelLabels.get(cell.model);
}

// The control and intervention squares for the same query share one target.
// Null detail IDs and omitted scalar scores never receive an interactive target.
function interactionGroups(asset) {
  if (asset.kind === 'tasks_by_models') {
    return asset.cells.filter(cell => !cell.omitted).map(cell => ({ cells: [cell], cell, scalar: true }));
  }
  const groups = new Map();
  for (const cell of asset.cells) {
    if (!cell.detail_id) continue;
    if (!groups.has(cell.detail_id)) groups.set(cell.detail_id, { cells: [], cell, scalar: false });
    groups.get(cell.detail_id).cells.push(cell);
  }
  return Array.from(groups.values());
}

// Named display slots preserve semantic alignment for replacement queries.
// Figure 2 is reordered to match the three rows in main-text Fig. 2E.
const galleryLayouts = {
  figure_2: [{ component: 'separability', slots: ['Q1', 'Q3', 'Q2', 'Q4', 'Q5', 'Q6'] }],
  figure_3: [{ component: 'role_swap', slots: ['Q1', 'Q2', 'Q3', 'Q4'] }],
  figure_4: [{ component: 'composition', slots: ['Q1', 'Q2', 'Q3', 'Q4'] }],
  figure_5: [
    { component: 'keys_first', title: 'Informational bottlenecks', slots: ['Q2', 'Q1'] },
    { component: 'editing', title: 'Name-to-symbol editing', slots: ['Q2', 'Q1'] }
  ]
};

function galleryPlan(figure, cell) {
  const querySummary = summaries.get(figure + '/tasks_by_queries/' + cell.model);
  return galleryLayouts[figure].map(layout => ({
    title: layout.title,
    slots: layout.slots.map(slot => {
      const match = querySummary.cells.find(candidate => candidate.task === cell.task &&
        candidate.component === layout.component && candidate.display_slot === slot && candidate.detail_id);
      return match ? detailAssets.get(match.detail_id) : null;
    })
  }));
}

function diagnosticsFor(figure, cell) {
  return (detailGroups.get([figure, cell.model, cell.task].join('/')) || [])
    .filter(asset => asset.kind !== 'responses');
}

function addHitTargets(svg, asset) {
  const overlay = document.createElementNS(svgNamespace, 'g');
  overlay.setAttribute('id', 'interactive-targets');
  const groups = interactionGroups(asset);
  for (const group of groups) {
    const originals = group.cells.map(cell => svg.querySelector('[id="' + cell.svg_id + '"]'));
    if (originals.some(element => !element)) throw new Error('A clickable cell is missing from the figure.');
    // All exported summary-cell groups share their axes coordinate system.
    const parent = originals[0].parentNode;
    if (originals.some(element => element.parentNode !== parent)) throw new Error('Cell coordinates do not share an axis.');
    if (!overlay.parentNode) parent.appendChild(overlay);
    const boxes = originals.map(element => {
      const [x,y,width,height] = JSON.parse(element.dataset.cellBounds);
      return {x,y,width,height};
    });
    const x = Math.min(...boxes.map(box => box.x));
    const y = Math.min(...boxes.map(box => box.y));
    const right = Math.max(...boxes.map(box => box.x + box.width));
    const bottom = Math.max(...boxes.map(box => box.y + box.height));
    const target = document.createElementNS(svgNamespace, 'g');
    const rect = document.createElementNS(svgNamespace, 'rect');
    for (const [key, value] of Object.entries({ x, y, width: right - x, height: bottom - y })) rect.setAttribute(key, value);
    rect.setAttribute('rx', '1');
    target.classList.add('summary-hit');
    target.setAttribute('role', 'button');
    target.setAttribute('tabindex', '0');
    target.setAttribute('aria-haspopup', 'dialog');
    target.setAttribute('aria-controls', 'plot-dialog');
    target.dataset.task = group.cell.task;
    target.dataset.model = group.cell.model;
    if (group.cell.detail_id) target.dataset.detailId = group.cell.detail_id;
    const label = 'Open detailed plot';
    target.setAttribute('aria-label', label);
    const title = document.createElementNS(svgNamespace, 'title');
    title.textContent = label;
    target.append(title, rect);
    target.addEventListener('click', () => openPlots(asset, group, target));
    target.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openPlots(asset, group, target);
      }
    });
    overlay.appendChild(target);
  }
}

function cancelPendingPlot() {
  ++plotRequest;
  pendingTrigger?.classList.remove('loading');
  pendingTrigger?.removeAttribute('aria-busy');
  pendingTrigger = null;
}

async function showSummary() {
  const request = ++summaryRequest;
  cancelPendingPlot();
  restoreFocus = false;
  if (dialog.open) dialog.close();
  selectedTrigger = null;
  const figure = experiment.value;
  const allModels = model.value === 'all';
  const id = figure + (allModels ? '/tasks_by_models' : '/tasks_by_queries/' + model.value);
  // Keep the existing view until the new SVG and explanatory images are ready.
  // Cached switches finish without showing a loading message or a blank frame.
  canvas.setAttribute('aria-busy', 'true');
  canvas.inert = true;
  status.textContent = '';
  status.classList.remove('loading');
  const loadingTimer = setTimeout(() => {
    if (request === summaryRequest) {
      status.classList.add('loading');
      status.textContent = 'Loading figure…';
    }
  }, 400);
  try {
    const [source] = await Promise.all([
      loadSummary(id), prepareExplanation(figure), document.fonts.ready
    ]);
    if (request !== summaryRequest) return;
    const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (parsed.querySelector('parsererror')) throw new Error('The summary could not be read.');
    const svg = document.importNode(parsed.documentElement, true);
    alignNoLegend(svg);
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', experiment.selectedOptions[0].textContent + ' · ' +
      (allModels ? 'Tasks by models. Select a cell to open detailed plots.' : modelLabels.get(model.value) + '. Select a query group to open its detailed plot.'));
    // Use one SVG-unit scale across experiments and views. Figure 2's
    // individual-model view is 64.6875% of its former full-container width
    // (0.75 × 0.75 × 1.15), with the same scale used for every summary.
    const reference = data.dimensions['figure_2/tasks_by_queries/gemma-27b'].width;
    const relativeWidth = data.dimensions[id].width / reference;
    canvas.style.width = (64.6875 * relativeWidth) + '%';
    canvas.style.minWidth = (31.05 * relativeWidth) + 'rem';
    styleSummary(svg);
    canvas.replaceChildren(svg);
    addHitTargets(svg, summaries.get(id));
    explanations.forEach(section => { section.hidden = section.id !== 'explanation-' + figure; });
    const copy = window.companionCopy[figure];
    const caption = document.querySelector('#summary-caption');
    caption.innerHTML = (allModels ? copy.all : copy.individual).replace('{model}', modelLabels.get(model.value));
    const notes = document.querySelector('#exception-notes');
    notes.innerHTML = copy.exceptions;
    for (const element of [...caption.querySelectorAll('.math'), ...notes.querySelectorAll('.math')]) {
      katex.render(element.dataset.tex, element, { throwOnError: true });
    }
    status.textContent = '';
  } catch (error) {
    if (request !== summaryRequest) return;
    status.textContent = 'This figure could not be loaded. Previous results, if any, remain displayed. ';
    const retry = document.createElement('button');
    retry.type = 'button'; retry.textContent = 'Try again';
    retry.addEventListener('click', showSummary); status.appendChild(retry);
    console.error(error);
  } finally {
    clearTimeout(loadingTimer);
    if (request === summaryRequest) {
      canvas.setAttribute('aria-busy', 'false');
      canvas.inert = false;
      status.classList.remove('loading');
    }
  }
}

async function preparePlot(asset, cell, referenceWidth = null) {
  if (!asset) {
    const missing = document.createElement('div');
    missing.className = 'plot-missing';
    missing.textContent = 'Query not applicable to this task.';
    return missing;
  }
  const image = new Image();
  image.className = 'plot-image';
  if (referenceWidth) image.style.width = (100 * data.dimensions[asset.id].width / referenceWidth) + '%';
  image.alt = labelFor(cell) + ' · ' + (asset.query || diagnosticLabels[asset.kind]) +
    (asset.conditions ? ' · ' + Object.keys(asset.conditions).map(label => label === 'Role-swapped mosaic' ? 'Mosaic' : label).join(' / ') : '');
  image.src = asset.display_path || 'assets/' + asset.paths.svg;
  try {
    await image.decode();
    return image;
  } catch (error) {
    const message = document.createElement('p');
    message.className = 'plot-error';
    message.setAttribute('role', 'alert');
    message.textContent = (asset.query || diagnosticLabels[asset.kind]) + ' — plot could not be loaded. ';
    const retry = document.createElement('button');
    retry.type = 'button'; retry.textContent = 'Try again';
    retry.addEventListener('click', async () => {
      retry.disabled = true;
      message.replaceWith(await preparePlot(asset, cell, referenceWidth));
    });
    message.appendChild(retry);
    return message;
  }
}

const diagnosticLabels = {
  erasure_curve: 'Full pruning trajectory',
  erasure_curve_zoom: 'Pruning trajectory — zoomed',
  remaining_keys_values: 'Remaining keys and values'
};

function addPruning(container, assets, cell, request, referenceWidth) {
  if (!assets.length) return;
  const section = document.createElement('details');
  section.className = 'pruning';
  const heading = document.createElement('summary');
  heading.textContent = 'Pruning trajectories';
  const grid = document.createElement('div');
  grid.className = 'diagnostic-gallery';
  section.append(heading, grid);
  let loaded = false;
  section.addEventListener('toggle', async () => {
    if (request !== plotRequest) return;
    dialog.classList.toggle('gallery-mode', centeredPopup || section.open);
    positionDialog();
    if (!section.open || loaded) return;
    loaded = true;
    grid.setAttribute('aria-busy', 'true');
    grid.textContent = 'Loading pruning trajectories…';
    const ordered = ['erasure_curve', 'erasure_curve_zoom', 'remaining_keys_values']
      .map(kind => assets.find(asset => asset.kind === kind)).filter(Boolean);
    const images = await Promise.all(ordered.map(asset => preparePlot(asset, cell, referenceWidth)));
    if (request !== plotRequest) return;
    const panels = images.map((image, index) => {
      const panel = document.createElement('div');
      const ratio = data.dimensions[ordered[index].id].width / referenceWidth;
      image.style.width = '100%';
      panel.style.width = 'calc((100% - .4rem) * ' + (ratio / 2) + ')';
      if (ordered[index].kind === 'remaining_keys_values') {
        panel.classList.add('wide');
        panel.style.width = '100%';
        image.style.width = 'calc((100% - .4rem) * ' + (ratio / 2) + ')';
      }
      panel.appendChild(image); return panel;
    });
    grid.replaceChildren(...panels);
    grid.setAttribute('aria-busy', 'false');
    positionDialog();
  });
  container.appendChild(section);
}

async function openPlots(asset, group, trigger) {
  cancelPendingPlot();
  const request = plotRequest;
  pendingTrigger = trigger;
  trigger.classList.add('loading'); trigger.setAttribute('aria-busy', 'true');
  const cell = group.cell;
  const container = document.createElement('div');
  const referenceWidth = responseReferenceWidth;
  if (group.scalar) {
    const plan = galleryPlan(asset.figure, cell);
    const sections = await Promise.all(plan.map(async part => {
      const section = document.createElement('section'); section.className = 'component-section';
      if (part.title) {
        const title = document.createElement('h2'); title.className = 'component-heading'; title.textContent = part.title;
        section.appendChild(title);
      }
      const grid = document.createElement('div'); grid.className = 'plot-gallery';
      grid.append(...await Promise.all(part.slots.map(plot => preparePlot(plot, cell, referenceWidth))));
      section.appendChild(grid); return section;
    }));
    container.append(...sections);
  } else {
    container.appendChild(await preparePlot(detailAssets.get(cell.detail_id), cell));
  }
  // Nothing visible is replaced until all requested plots are decoded. A newer
  // click, selection change, or Escape invalidates this request.
  if (request !== plotRequest) return;
  trigger.classList.remove('loading'); trigger.removeAttribute('aria-busy'); pendingTrigger = null;
  selectedTrigger?.classList.remove('selected');
  selectedTrigger = trigger; trigger.classList.add('selected');
  centeredPopup = group.scalar;
  // Keep the same SVG-unit scale while letting a single popup fit the actual
  // artwork width. Galleries retain their existing two-column layout.
  dialog.style.setProperty('--single-width-ratio', group.scalar ? '1' :
    String(data.dimensions[cell.detail_id].width / referenceWidth));
  dialog.classList.toggle('gallery-mode', centeredPopup);
  if (group.scalar) addPruning(container, diagnosticsFor(asset.figure, cell), cell, request, referenceWidth);
  content.replaceChildren(container);
  dialog.setAttribute('aria-label', labelFor(cell) + (group.scalar ? ' · Detailed plots' : ' · ' + cell.query));
  restoreFocus = true;
  const page = document.documentElement;
  const scrollbarWidth = window.innerWidth - page.clientWidth;
  page.style.setProperty('--scrollbar-compensation', CSS.supports('scrollbar-gutter', 'stable') ? '0px' : scrollbarWidth + 'px');
  const scrollX = window.scrollX, scrollY = window.scrollY;
  page.classList.add('modal-open');
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  window.scrollTo(scrollX, scrollY);
  positionDialog();
}

function positionDialog() {
  if (!dialog.open || !selectedTrigger) return;
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
  const width = viewport?.width || window.innerWidth, height = viewport?.height || window.innerHeight;
  const popup = dialog.getBoundingClientRect();
  const target = selectedTrigger.getBoundingClientRect();
  const x = centeredPopup ? left + (width - popup.width) / 2 : target.left + (target.width - popup.width) / 2;
  const y = centeredPopup ? top + (height - popup.height) / 2 : target.top + (target.height - popup.height) / 2;
  const gap = 12;
  dialog.style.left = Math.max(left + gap, Math.min(x, left + width - popup.width - gap)) + 'px';
  dialog.style.top = Math.max(top + gap, Math.min(y, top + height - popup.height - gap)) + 'px';
}

experiment.addEventListener('change', showSummary);
model.addEventListener('change', showSummary);
document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  const box = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right ||
    event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
});
dialog.addEventListener('close', () => {
  cancelPendingPlot();
  document.documentElement.classList.remove('modal-open');
  document.documentElement.style.removeProperty('--scrollbar-compensation');
  selectedTrigger?.classList.remove('selected');
  if (restoreFocus && selectedTrigger?.isConnected) selectedTrigger.focus({ preventScroll: true });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open) cancelPendingPlot();
});
window.addEventListener('resize', () => {
  const svg = canvas.querySelector('svg');
  if (svg) styleSummary(svg);
  positionDialog();
});
document.querySelector('.figure-scroll').addEventListener('scroll', positionDialog);
window.visualViewport?.addEventListener('resize', positionDialog);
window.visualViewport?.addEventListener('scroll', positionDialog);
showSummary();
