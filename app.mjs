import { replay, scenarios } from './engine.mjs';

const get = id => document.getElementById(id);
const picker = get('scenario');
for (const [id, scenario] of Object.entries(scenarios)) {
  picker.add(new Option(scenario.label, id));
}

let timer;
let rows;
let index;
function render(count) {
  index = count;
  const current = scenarios[picker.value];
  const row = rows[index - 1];
  for (const id of ['venue', 'naive', 'reconciled']) {
    get(id).textContent = row?.[id] ?? 0;
  }
  for (const label of document.querySelectorAll('.metrics span')) {
    const value = label.previousElementSibling.textContent;
    const unit = current.unit ?? 'units';
    label.textContent = value === '1' ? unit.slice(0,-1) : unit;
  }
  const body = document.querySelector('tbody');
  body.replaceChildren();
  rows.slice(0, index).forEach((item, i) => {
    const tr = body.insertRow();
    for (const value of [i + 1, item.text, item.naive, item.reconciled]) {
      tr.insertCell().textContent = value;
    }
  });
  const done = index === rows.length;
  if (done) stop();
  get('lesson').textContent = done ? current.lesson :
    index === 0 ? 'Start the replay or step through each exchange event.' :
    'Step ' + index + ' of ' + rows.length + '. ' + row.text;
  get('reset').disabled = index === 0 && !timer;
  get('step').textContent = done ? 'Step from start' : 'Step';
}
function stop() {
  clearInterval(timer);
  timer = undefined;
  get('play').textContent = 'Replay';
}
function loadScenario() {
  stop();
  const key = location.hash.slice(1);
  picker.value = Object.hasOwn(scenarios, key) ? key : 'delayed';
  const scenario = scenarios[picker.value];
  get('title').textContent = scenario.title;
  get('intro').textContent = scenario.intro;
  rows = replay(scenario.events);
  render(rows.length);
}
picker.onchange = () => { location.hash = picker.value; };
window.onhashchange = loadScenario;
get('reset').onclick = () => { stop(); render(0); };
get('step').onclick = () => { stop(); render(index === rows.length ? 1 : index + 1); };
get('play').onclick = () => {
  if (timer) {
    stop();
    get('play').textContent = 'Resume';
    return;
  }
  if (index === rows.length) render(0);
  get('play').textContent = 'Pause';
  timer = setInterval(() => render(index + 1), 1700);
  get('reset').disabled = false;
};
loadScenario();
