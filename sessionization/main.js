import { bindActions } from "./js/actions.js";
import { createCanvas } from "./js/canvas.js";
import { bindControls, populateClientSelect, populateDomainOptions, syncLabels } from "./js/controls.js";
import { indexNodes, indexSessionsByDomain, listClients, loadData } from "./js/data.js";
import { els } from "./js/dom.js";
import { renderHeaderStats } from "./js/header.js";
import { renderLegend } from "./js/legend.js";
import { render } from "./js/render.js";
import { balanceColor } from "./js/scales.js";
import { createZoom } from "./js/zoom.js";

const { svg, gZoom, width, height } = createCanvas(els.chart);
const tooltip = d3.select("#tooltip");

renderLegend(els.legend);

let data;
try {
  data = await loadData();
} catch (err) {
  els.loading.innerHTML = `<div>Could not load <span class="mono">out/transitions.json</span>.</div><div class="small">Run <span class="mono">python app.py</span> first, then serve this folder over HTTP.</div>`;
  throw err;
}
const { transitions, sessions, byClient } = data;
els.loading.remove();

const clients = listClients(sessions);
populateClientSelect(clients, sessions);
populateDomainOptions(transitions);

const domainToSessions = indexSessionsByDomain(sessions);
const nodeIndex = indexNodes(transitions);

renderHeaderStats(els.headerStats, els.headerSub, { transitions, sessions, clients });

const zoom = createZoom(svg, gZoom);

const ctx = {
  svg,
  gZoom,
  zoom,
  tooltip,
  width,
  height,
  chartEl: els.chart,
  transitions,
  sessions,
  byClient,
  domainToSessions,
  nodeIndex,
  color: balanceColor,
  setClient: (client) => {
    els.clientSelect.value = client;
    render(ctx);
  },
};

syncLabels();
bindControls(ctx);
bindActions(ctx);

render(ctx);
