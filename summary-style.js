// Match the SI grid borders. Prediction SVGs use this same treatment, adjusted
// for their display scale; tensor rectangles are never selected or restyled.
const predictionBorder = 0.855 * (76 * .646875 / 424.911304) / (58 * .8 / 413.625);
const predictionRadius = predictionBorder * .8 / .855;
function styleSummary(svg) {
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => {
    const e = document.createElementNS(ns, tag);
    for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
    return e;
  };
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const explanationScale = Math.min(58*rem, Math.max(46*rem, innerWidth-4*rem)) * .8 / 413.625;
  const summaryScale = canvas.getBoundingClientRect().width / svg.viewBox.baseVal.width;
  const border = predictionBorder * explanationScale / summaryScale;
  const radius = predictionRadius * explanationScale / summaryScale;
  const cells = [...svg.querySelectorAll('g[id^="summary-cell-"]')].map(group => {
    let shape = group.querySelector('path, rect');
    let bounds;
    if (group.dataset.cellBounds) bounds = JSON.parse(group.dataset.cellBounds);
    else {
      const values = shape.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const xs = values.filter((_,i)=>i%2===0), ys = values.filter((_,i)=>i%2===1);
      bounds = [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];
      group.dataset.cellBounds = JSON.stringify(bounds);
      const rect = make('rect', {fill:shape.style.fill || '#fff'});
      shape.replaceWith(rect); shape = rect;
    }
    const [x,y,w,h] = bounds;
    for (const [key,value] of Object.entries({x:x+border/2,y:y+border/2,width:w-border,height:h-border,rx:radius,ry:radius})) shape.setAttribute(key,value);
    return {group,shape,x,y,w,h};
  });
  svg.querySelector('#summary-border-backing')?.remove();
  svg.querySelector('#summary-rounded-clips')?.remove();
  const backing = make('g',{id:'summary-border-backing'});
  const clips = make('defs',{id:'summary-rounded-clips'});
  svg.prepend(clips);
  const blocks=[];
  const columns=[...new Set(cells.map(c=>c.x))].sort((a,b)=>a-b);
  for (const x of columns) {
    const last=blocks.at(-1);
    if (last && Math.abs(x-last.at(-1)-cells[0].w)<.001) last.push(x);
    else blocks.push([x]);
  }
  for (const block of blocks) {
    const members=cells.filter(c=>block.includes(c.x));
    const x=Math.min(...members.map(c=>c.x)),y=Math.min(...members.map(c=>c.y));
    const right=Math.max(...members.map(c=>c.x+c.w)),bottom=Math.max(...members.map(c=>c.y+c.h));
    backing.append(make('rect',{x:x-border/2,y:y-border/2,width:right-x+border,height:bottom-y+border,rx:radius+border,ry:radius+border,fill:'#000'}));
  }
  cells[0].group.before(backing);
  for (const c of cells) {
    const clip=make('clipPath',{id:'round-'+c.group.id}); clip.append(c.shape.cloneNode()); clips.append(clip);
  }
  for (const path of svg.querySelectorAll('path')) {
    const d=path.getAttribute('d') || '';
    if (/^\s*M\s+[-\d.]+\s+[-\d.]+\s+L\s+[-\d.]+\s+[-\d.]+\s*$/.test(d)) {
      const [x1,y1,x2,y2]=d.match(/-?\d+(?:\.\d+)?/g).map(Number);
      const cell=cells.find(c=>Math.abs(c.x-Math.min(x1,x2))<.001 && Math.abs(c.y-Math.min(y1,y2))<.001 && Math.abs(c.w-Math.abs(x2-x1))<.001 && Math.abs(c.h-Math.abs(y2-y1))<.001);
      if(cell) path.setAttribute('clip-path','url(#round-'+cell.group.id+')');
    }
    if (path.style.strokeWidth) {
      if (!path.dataset.originalStroke) path.dataset.originalStroke=path.style.strokeWidth;
      const isResponseLegend = path.closest('#axes_2') && path.style.fill === 'none' && ['#404040', 'rgb(64, 64, 64)', '#222222', 'rgb(34, 34, 34)'].includes(path.style.stroke);
      path.style.strokeWidth=parseFloat(path.dataset.originalStroke)*(border/.45)*(isResponseLegend ? 2 / 3 : 1);
    }
    if(path.closest('#axes_2') && path.style.stroke === 'rgb(64, 64, 64)') {
      path.style.stroke='#222';path.style.strokeLinejoin='round';
    }
  }
  // Equality-task daggers were removed from the SI; their omission rules stay intact.
  if (experiment.value==='figure_3') {
    for (const use of svg.querySelectorAll('use')) {
      if (use.getAttribute('xlink:href')==='#DejaVuSans-2020' || use.getAttribute('href')==='#DejaVuSans-2020') use.remove();
    }
  }
}
