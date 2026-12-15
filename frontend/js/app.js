import {api} from './api.js';
import {setupDiagram} from './diagram.js';
import {definitions,annotated,anatomy,narrate,diff,outcome,summary,nodeNotes} from './panels.js';
import {setupShortcuts} from './shortcuts.js';
import {setupTour} from './tour.js';

const get = id => document.getElementById(id);
const editor = get('payload');
const narrowScreen = matchMedia('(max-width: 43rem)');
function adaptPanels() {
  get('rail-fold').open = !narrowScreen.matches;
  get('inspect-fold').open = !narrowScreen.matches;
}
adaptPanels();
narrowScreen.addEventListener('change',adaptPanels);
const diagram = setupDiagram(openNode);
let scenario, trace, selectedNode, timer, debounce, revision = 0, index = -1;
let view = 'Request';
let compareVersion = 0;
let pausedAtBreakpoint = false;
const nodeNames = {client:'Client', gateway:'API Gateway', backend:'Backend', database:'Database'};
const statusNames = {safe:'✓ Safe', suspicious:'△ Suspicious', compromised:'✕ Attack', blocked:'⊘ Blocked'};

function buildEventList() {
  const list = get('event-list');
  list.replaceChildren();
  get('event-count').textContent = trace ? trace.steps.length + ' events' : '';
  trace?.steps.forEach((step, i) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.className = 'event-row';
    const number = document.createElement('span');
    number.className = 'event-index';
    number.textContent = String(i + 1).padStart(2,'0');
    const node = document.createElement('strong');
    node.textContent = nodeNames[step.node];
    const status = document.createElement('span');
    status.className = 'event-status ' + step.status;
    status.textContent = statusNames[step.status];
    button.append(number,node,status);
    const tip = document.createElement('span');
    tip.className = 'event-tip';
    tip.id = 'event-tip-' + i;
    tip.setAttribute('role','tooltip');
    tip.textContent = step.message;
    button.setAttribute('aria-describedby',tip.id);
    button.onclick = () => seek(i);
    item.append(button,tip);
    list.append(item);
  });
}

function flags() {
  return Object.fromEntries([...get('defenses').querySelectorAll('input')].map(input => [input.value,input.checked && !input.disabled]));
}
function body() { return {scenario_id:scenario.id, payload:editor.value, defenses:flags()}; }
function stop() { clearTimeout(timer); timer = null; }
function controls() {
  const last = index === trace?.steps.length - 1;
  get('play').disabled = !trace || Boolean(timer);
  get('run').disabled = !scenario || Boolean(timer);
  get('run').textContent = timer ? 'Running…' : 'Run';
  get('pause').disabled = !timer;
  get('position').disabled = !trace;
  get('forward').disabled = !trace || last;
  get('back').disabled = index < 0;
  get('reset').disabled = !trace;
  get('compare').disabled = !scenario;
}
function openNode(name,element) {
  closeNode(false);
  selectedNode = element;
  element.setAttribute('aria-expanded','true');
  get('node-name').textContent = name;
  get('inspect-fold').open = true;
  get('details').hidden = false;
  updateNode();
  get('close').focus();
}
function closeNode(focus = true) {
  if (!selectedNode) return;
  selectedNode.setAttribute('aria-expanded','false');
  if (focus) selectedNode.focus();
  selectedNode = null;
  get('details').hidden = true;
}
function updateNode() {
  if (!selectedNode) return;
  const id = selectedNode.dataset.node;
  const visit = trace?.steps.slice(0,index+1).filter(s => s.node === id).at(-1);
  const notes = [...nodeNotes[id],visit?.message || 'No visit through the selected step.'];
  const panel = get('node-info');
  panel.replaceChildren();
  ['What this does','What can go wrong here','This run'].forEach((title,i) => {
    const heading = document.createElement('h3');
    heading.textContent = title;
    const p = document.createElement('p');
    p.textContent = notes[i];
    panel.append(heading,p);
  });
}
function previewRequest() {
  const host = ' HTTP/1.1\nHost: lab.example.invalid';
  // URLSearchParams also handles unfinished Unicode input while typing.
  const encoded = new URLSearchParams({q:editor.value}).toString().slice(2).replaceAll('+','%20');
  if (scenario.id === 'sqli') return 'GET /demo/search?q=' + encoded + host;
  if (scenario.id === 'idor') return 'GET ' + encoded.replaceAll('%2F','/') + host;
  return 'POST /demo/comments' + host + '\nContent-Type: application/json\n\n' + JSON.stringify({comment:editor.value});
}
function inspect() {
  const el = get('evidence');
  el.replaceChildren();
  if (!scenario) return;
  const step = trace?.steps[index];
  if (view === 'Code') diff(el,scenario.code_samples);
  else {
    const pre = document.createElement('pre');
    if (view === 'Request') pre.textContent = step?.http.request || trace?.steps[0].http.request || previewRequest();
    if (view === 'Response') pre.textContent = step?.http.response || 'Step through the trace to inspect its response.';
    if (view === 'Log') pre.textContent = step?.log || 'Waiting for a selected step.';
    el.append(pre);
  }
  updateNode();
}
function render(animate = false) {
  const step = trace?.steps[index];
  diagram.show(trace,index,editor.value,animate);
  const slider = get('position');
  slider.max = trace?.steps.length || 1;
  slider.value = index + 1;
  for (const [i,row] of Array.from(get('event-list').children).entries()) {
    row.firstChild.setAttribute('aria-current',i === index ? 'step' : 'false');
  }
  const playbackState = pausedAtBreakpoint ? 'Ⅱ Breakpoint' : timer ? '▶ Playing' :
    index < 0 ? '○ Ready' : index === trace?.steps.length - 1 ? '✓ Complete' : 'Ⅱ Paused';
  get('map-state').textContent = step ? playbackState + ' · ' + nodeNames[step.node] : playbackState;
  get('step-number').textContent = (index + 1) + ' / ' + (trace?.steps.length || 0);
  let message = step?.message || 'Edit the payload or run the request to follow its path.';
  if (step?.status === 'blocked' && trace.defense) message = trace.defense + ' · ' + message;
  narrate(get('feedback'),message);
  get('result').replaceChildren();
  if (trace && index === trace.steps.length - 1) summary(get('result'),trace,'Run summary');
  inspect();
  controls();
}
function advance() {
  stop();
  if (!trace) return;
  if (index === trace.steps.length-1) index = -1;
  index++;
  pausedAtBreakpoint = index < trace.steps.length - 1 && get('break-at').value === trace.steps[index].node;
  if (!pausedAtBreakpoint && index < trace.steps.length - 1) timer = setTimeout(advance,Number(get('speed').value));
  render(true);
}
function seek(step) {
  stop();
  pausedAtBreakpoint = false;
  if (!trace) return;
  index = Math.min(trace.steps.length-1,Math.max(-1,step));
  render();
}
function failure(error,el) {
  if (error.status === 401) location.replace('/login');
  else el.textContent = '⚠ Request failed. Try again.';
}
async function load(token,play) {
  try {
    const result = await api('/api/simulate',{method:'POST',body:body()});
    if (revision !== token) return;
    trace = result;
    buildEventList();
    get('outcome').textContent = outcome(trace);
    get('outcome').className = trace.outcome === 'compromised' ? 'danger' : 'safe';
    if (play) advance(); else render();
  } catch (e) { if (revision === token) failure(e,get('outcome')); }
}
function update(play = false) {
  const token = ++revision;
  compareVersion++;
  stop();
  clearTimeout(debounce);
  trace = null;
  buildEventList();
  pausedAtBreakpoint = false;
  index = -1;
  get('comparison').replaceChildren();
  get('outcome').className = '';
  get('outcome').textContent = 'Updating preview…';
  diagram.defenses(flags(),scenario.id);
  anatomy(get('anatomy'),editor.value,scenario);
  render();
  if (play) load(token,true);
  else debounce = setTimeout(() => load(token,false),100);
}
function choose(item) {
  scenario = item;
  get('analysis-title').textContent = item.name + ' analysis';
  editor.value = item.normal_input;
  editor.disabled = false;
  get('description').textContent = item.description;
  closeNode(false);
  for (const tab of get('scenarios').children) tab.setAttribute('aria-pressed',String(tab.value === item.id));
  for (const input of get('defenses').querySelectorAll('input')) {
    input.checked = false;
    input.disabled = !item.defenses.includes(input.value);
    input.closest('section').querySelector('small').hidden = !input.disabled;
  }
  update();
}
for (const [key,[name,description,help]] of Object.entries(definitions)) {
  const section = document.createElement('section');
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox'; input.value = key; input.disabled = true;
  input.onchange = () => update();
  label.append(input,name);
  const explanation = document.createElement('p');
  explanation.textContent = description;
  const note = document.createElement('small');
  note.textContent = 'Not used in this scenario';
  const helpButton = annotated('?',help);
  helpButton.firstChild.setAttribute('aria-label','Explain '+name);
  section.append(label,helpButton,explanation,note);
  get('defenses').append(section);
}
for (const name of ['Request','Response','Log','Code']) {
  const button = document.createElement('button');
  button.textContent = name;
  button.setAttribute('aria-pressed',String(name === view));
  button.onclick = () => {
    view = name;
    for (const tab of get('tabs').children) tab.setAttribute('aria-pressed',String(tab === button));
    inspect();
  };
  get('tabs').append(button);
}
get('close').onclick = () => closeNode();
editor.oninput = () => update();
for (const [id,key] of [['attack','sample_payload'],['normal','normal_input']]) {
  get(id).onclick = () => { if (scenario) { editor.value = scenario[key]; update(); } };
}
get('run').onclick = () => { if (trace) { index = -1; advance(); } else update(true); };
get('play').onclick = advance;
get('speed').onchange = () => {
  if (timer) { stop(); timer = setTimeout(advance,Number(get('speed').value)); }
};
get('break-at').onchange = () => {
  diagram.breakpoint(get('break-at').value);
  pausedAtBreakpoint = false;
  render();
};
get('pause').onclick = () => { stop(); render(); };
get('back').onclick = () => seek(index-1);
get('forward').onclick = () => seek(index+1);
get('reset').onclick = () => { compareVersion++; get('comparison').replaceChildren(); seek(-1); };
get('position').oninput = e => seek(Number(e.target.value)-1);
get('compare').onclick = async () => {
  const token = ++compareVersion;
  const config = body();
  const panel = get('comparison');
  panel.textContent = 'Comparing…';
  try {
    const results = await Promise.all([false,true].map(enabled => api('/api/simulate',{method:'POST',body:{
      ...config,defenses:Object.fromEntries(scenario.defenses.map(k => [k,enabled])),
    }})));
    if (token !== compareVersion) return;
    panel.replaceChildren();
    results.forEach((result,i) => summary(panel,result,i ? 'Defenses on' : 'Defenses off'));
    const difference = results[0].steps.findIndex((step,i) => {
      const other = results[1].steps[i];
      return !other || step.node !== other.node || step.status !== other.status || step.message !== other.message;
    });
    if (difference >= 0) {
      results.forEach((result,i) => {
        const cut = Math.min(difference,result.steps.length-1);
        const inspectChange = document.createElement('button');
        inspectChange.textContent = 'Inspect change at ' + nodeNames[result.steps[cut].node];
        inspectChange.onclick = () => {
          stop();
          clearTimeout(debounce);
          revision++;
          pausedAtBreakpoint = false;
          for (const input of get('defenses').querySelectorAll('input')) input.checked = Boolean(i) && !input.disabled;
          diagram.defenses(flags());
          trace = result;
          get('outcome').textContent = outcome(trace);
          get('outcome').className = trace.outcome === 'compromised' ? 'danger' : 'safe';
          buildEventList();
          seek(cut);
          get('event-list').children[cut].firstChild.focus();
        };
        panel.children[i].append(inspectChange);
      });
    } else {
      const note = document.createElement('p');
      note.className = 'compare-code';
      note.textContent = 'Both configurations produced the same trace for this input.';
      panel.append(note);
    }
    const samples = document.createElement('div');
    samples.className = 'compare-code';
    diff(samples,scenario.code_samples);
    panel.append(samples);
  } catch (e) { if (token === compareVersion) failure(e,panel); }
};
setupShortcuts(id => get(id).click(),() => Boolean(timer),closeNode);
try {
  const catalog = await api('/api/scenarios');
  for (const item of catalog) {
    const tab = document.createElement('button');
    tab.value = item.id; tab.textContent = item.name; tab.onclick = () => choose(item);
    get('scenarios').append(tab);
  }
  choose(catalog[0]);
  setupTour();
} catch (e) { failure(e,get('outcome')); }
