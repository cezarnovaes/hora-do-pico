import { LIMITS, POLICIES, PRESETS, PROFILES } from './scenarios.js';
import {
  displayClock, displayDecimal, displayDuration, displayInteger, displayPercent, displayPrecisePercent, escapeHtml, icon, stageIcon,
} from './format.js';

export function layout() {
  return `
    <a href="#main-content" class="skip-link">Skip to content</a>
    <header class="topbar">
      <div class="topbar-inner wrap">
        <a class="brand" href="#simulation"><span class="brand-icon">${icon('Activity', 21)}</span>RushHour Sim</a>
        <nav class="main-nav" aria-label="Main navigation">
          <a href="#simulation" data-route="simulation">${icon('Activity', 17)}<span>Simulation</span></a>
          <a href="#compare" data-route="comparison">${icon('GitCompareArrows', 17)}<span>Compare</span></a>
        </nav>
        <button type="button" class="button button-help" data-action="help">${icon('CircleHelp', 19)}<span>How to use</span></button>
      </div>
    </header>
    <main id="main-content" class="wrap page" tabindex="-1"></main>
    <div class="sr-only" role="status" id="announcement"></div>
    <dialog id="guide" aria-labelledby="guide-title">
      <div class="dialog-head">
        <h2 id="guide-title">How to use</h2>
        <form method="dialog"><button class="icon-button soft" aria-label="Close guide">${icon('X', 21)}</button></form>
      </div>
      <ol class="guide-steps">
        <li><strong>Watch the operation in motion.</strong><span>Start the simulation or scrub the timeline. Each card shows the waiting queue and active workers at that stage.</span></li>
        <li><strong>Spot where queues build up.</strong><span>The summary covers the full shift. Average time and P90 measure arrival to completion—P90 is the threshold within which 90% of orders finish.</span></li>
        <li><strong>Test a change.</strong><span>Pin a baseline, return to the simulation, and adjust staffing or queue discipline. Keep demand and target settings unchanged to compare against the exact same order stream.</span></li>
      </ol>
      <p class="guide-note">Orders are deterministically simulated. At 1× speed, one real second advances one simulated minute.</p>
    </dialog>`;
}

function selectOptions(entries, selected) {
  return entries.map(([value, text]) => `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(text)}</option>`).join('');
}

function intro(config, comparison = false) {
  return `
    <div class="intro">
      <div>
        <div class="eyebrow"><span></span> DISCRETE-EVENT QUEUE SIMULATOR</div>
        <h1>${comparison ? 'Compare scenarios' : escapeHtml(config.name)}</h1>
        <p>${comparison ? 'Measure how a staffing or workflow change affects wait times and queues.' : escapeHtml(config.description)}</p>
      </div>
      ${comparison ? `<a class="button secondary" href="#simulation">${icon('Activity', 17)} Back to simulation</a>` : `
        <div class="intro-tools"><label class="preset-field">
          <span>Demo scenario</span>
          <span class="select-shell preset-select">${icon('Coffee', 18)}
            <select id="preset" aria-label="Demo scenario">${selectOptions(PRESETS.map(({ id, name }) => [id, name]), config.id)}</select>
            ${icon('ChevronDown', 16)}
          </span>
        </label>
        <button type="button" class="button secondary mobile-edit" data-action="edit">${icon('Settings2', 17)} Configure</button></div>`}
    </div>`;
}

function operation(config, run, speed) {
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return `
    <section class="operation" aria-labelledby="operation-title">
      <div class="operation-head">
        <div><p class="operation-kicker"><span></span> ORDER FLOW</p><h2 id="operation-title">Live operation</h2></div>
        <div class="operation-counts" aria-label="Operation counters">
          <span><strong id="arrivals">0</strong><small>Arrivals</small></span>
          <span><strong id="completed">0</strong><small>Completed</small></span>
        </div>
      </div>
      <ol class="station-flow" aria-label="Operation stages">
        ${config.stages.map((stage, index) => `
          <li class="station" data-station="${index}">
            <div class="station-header">
              <span class="station-icon ${stage.icon}">${icon(stageIcon[stage.icon], 20)}</span>
              <div><h3>${escapeHtml(stage.name)}</h3><p>${plural(stage.workers, 'worker')}</p></div>
            </div>
            <div class="station-queue"><span>In queue</span><strong data-waiting>0</strong></div>
            <div class="ticket-row" data-tickets aria-hidden="true"></div>
            <div class="station-active" data-active></div>
          </li>`).join('')}
      </ol>
      <div class="transport">
        <div class="transport-buttons">
          <button type="button" class="button play-button" data-action="play">${icon('Play', 17)} Start</button>
          <button type="button" class="icon-button dark-button" aria-label="Reset simulation" title="Reset simulation" data-action="reset">${icon('RotateCcw', 17)}</button>
          <button type="button" class="icon-button dark-button" aria-label="Jump to end of shift" title="Jump to end of shift" data-action="end">${icon('SkipForward', 18)}</button>
        </div>
        <div class="transport-timeline">
          <div class="timeline-label"><span id="playback-state">Ready to start</span><span class="timeline-time"><strong id="time">${displayClock(0)}</strong> / ${displayClock(run.end)}</span></div>
          <input type="range" id="timeline" aria-label="Timeline" min="0" max="${run.end}" step="1" value="0" />
        </div>
        <label class="select-shell speed-select">
          <span class="sr-only">Simulation speed</span>
          <select id="speed">${selectOptions([['1', '1×'], ['2', '2×'], ['4', '4×'], ['8', '8×']], String(speed))}</select>
          ${icon('ChevronDown', 13)}
        </label>
      </div>
    </section>`;
}

function summary(config, run) {
  const { stats } = run;
  const items = [
    ['Clock3', 'Average time', displayDuration(stats.meanTime), 'Arrival to completion', 'peach'],
    ['Timer', 'P90 time', displayDuration(stats.p90), '90% of orders finish within', 'lavender'],
    ['ListOrdered', 'Peak queue', displayInteger(stats.maxQueue), 'Orders waiting at once', 'sand'],
    ['Target', 'Within target', displayPercent(stats.targetRate), `Delivered within ${config.target} min`, 'mint'],
  ];
  return `
    <section class="summary" aria-labelledby="summary-title">
      <div class="section-head summary-head">
        <div><h2 id="summary-title">Shift summary</h2><p>${stats.count} ${stats.count === 1 ? 'simulated order' : 'simulated orders'}${stats.overtime ? ` · ${displayDuration(stats.overtime)} overtime` : ''}</p></div>
        <button type="button" class="button secondary compact" data-action="download">${icon('Download', 16)} Export CSV</button>
      </div>
      <div class="kpi-grid">
        ${items.map(([symbol, title, value, caption, style]) => `
          <div class="kpi"><div class="kpi-top"><span class="kpi-icon ${style}">${icon(symbol, 17)}</span><h3>${title}</h3></div>
            <strong>${value}</strong><p>${caption}</p>
          </div>`).join('')}
      </div>
    </section>`;
}

function trajectory(run) {
  const worst = run.stats.bottleneck;
  return `
    <section class="panel chart-panel" aria-labelledby="chart-title">
      <div class="section-head">
        <div><h2 id="chart-title">Queue over shift</h2><p>Orders waiting across all stages</p></div>
        <div class="chart-legend"><span></span> Total in queue</div>
      </div>
      <div class="chart-shell">
        <canvas id="queue-chart" aria-hidden="true"></canvas>
        <div class="chart-tooltip" id="chart-tooltip" hidden></div>
      </div>
      <p class="chart-readout" id="chart-readout"></p>
      <div class="insight">
        <span class="insight-icon">${icon('Activity', 19)}</span>
        <div><strong>${worst ? `Longest wait at ${escapeHtml(worst.name)}` : 'No queues recorded'}</strong>
        <p>${worst ? `Average wait at this stage was ${displayDuration(worst.meanWait)}.` : 'No order had to wait for service across the simulated stages.'}</p></div>
      </div>
      <details class="stage-results">
        <summary>View stage breakdown ${icon('ChevronDown', 17)}</summary>
        <div class="table-wrapper" tabindex="0" role="region" aria-label="Performance by stage">
          <table><thead><tr><th scope="col">Stage</th><th scope="col">Avg wait</th><th scope="col">Max wait</th><th scope="col">Utilization</th></tr></thead>
          <tbody>${run.stats.stages.map((stage) => `<tr><th scope="row">${escapeHtml(stage.name)}</th><td>${displayDuration(stage.meanWait)}</td><td>${displayDuration(stage.maxWait)}</td><td>${displayPercent(stage.occupancy)}</td></tr>`).join('')}</tbody></table>
        </div>
      </details>
    </section>`;
}

const values = (value) => Number.isFinite(value) ? value : '';

function numberField(key, label, value, suffix, extra = '') {
  const [min, max] = LIMITS[key];
  return `
    <label class="field">${label}
      <span class="input-shell"><input type="number" data-field="${key}" value="${values(value)}" min="${min}" max="${max}" required ${extra} />${suffix ? `<span aria-hidden="true">${suffix}</span>` : ''}</span>
    </label>`;
}

export function stageEditor(stages) {
  return stages.map((stage, index) => `
    <div class="edit-stage" data-edit-stage="${index}">
      <div class="edit-stage-head">
        <span draggable="true" class="stage-grip" title="Drag to reorder" aria-hidden="true">${icon('GripVertical', 17)}</span>
        <label class="stage-name"><span class="sr-only">Stage ${index + 1} name</span><input type="text" data-field="name" value="${escapeHtml(stage.name)}" maxlength="28" required /></label>
        <button type="button" class="mini-button" data-action="up" ${index === 0 ? 'disabled' : ''} aria-label="Move stage ${index + 1} up" title="Move stage up">${icon('ArrowUp', 14)}</button>
        <button type="button" class="mini-button" data-action="down" ${index === stages.length - 1 ? 'disabled' : ''} aria-label="Move stage ${index + 1} down" title="Move stage down">${icon('ArrowDown', 14)}</button>
        <button type="button" class="mini-button delete-stage" data-action="remove" ${stages.length === LIMITS.stages[0] ? 'disabled' : ''} aria-label="Remove stage ${index + 1}" title="Remove stage">${icon('Trash2', 14)}</button>
      </div>
      <div class="form-grid">
        ${numberField('workers', 'Workers', stage.workers, '', `aria-label="Workers in stage ${index + 1}"`)}
        ${numberField('service', 'Base time', stage.service, 's', `aria-label="Base service time in seconds for stage ${index + 1}"`)}
      </div>
    </div>`).join('');
}

function editor(draft, advanced) {
  return `
    <aside class="panel editor" aria-labelledby="editor-title" tabindex="-1">
      <div class="editor-head"><span class="editor-icon">${icon('Settings2', 21)}</span><div><h2 id="editor-title">Configure operation</h2><p>Tune demand and capacity.</p></div></div>
      <form id="scenario-form">
        <fieldset class="settings-group">
          <legend>Demand</legend>
          <div class="form-grid">
            ${numberField('duration', 'Shift duration', draft.duration, 'min', 'aria-label="Shift duration in minutes"')}
            ${numberField('demand', 'Orders per hour', draft.demand, '/h')}
          </div>
          <label class="field field-spaced">Arrival profile<span class="select-shell form-select"><select data-field="profile">${selectOptions(Object.entries(PROFILES), draft.profile)}</select>${icon('ChevronDown', 15)}</span></label>
          <details id="advanced"${advanced ? ' open' : ''}>
            <summary>More parameters ${icon('ChevronDown', 16)}</summary>
            <div class="form-grid">
              ${numberField('target', 'Delivery target', draft.target, 'min', 'aria-label="Delivery target in minutes"')}
              ${numberField('seed', 'Random seed', draft.seed, '')}
            </div>
            <label class="field field-spaced">Queue discipline<span class="select-shell form-select"><select data-field="policy">${selectOptions(Object.entries(POLICIES), draft.policy)}</select>${icon('ChevronDown', 15)}</span></label>
            <p class="form-hint">Keep the same seed and demand to replay the exact arrival stream.</p>
          </details>
        </fieldset>
        <fieldset class="settings-group stages-group">
          <legend>Workflow stages</legend>
          <div id="stage-editor">${stageEditor(draft.stages)}</div>
          <button type="button" class="button add-stage" data-action="add" ${draft.stages.length >= LIMITS.stages[1] ? 'disabled' : ''}>${icon('Plus', 17)} Add stage</button>
        </fieldset>
        <div class="editor-footer">
          <p id="draft-status" role="status">Operation up to date</p>
          <button class="button primary" id="apply" type="submit" disabled>${icon('Check', 18)} Apply changes</button>
        </div>
      </form>
    </aside>`;
}

export function simulationView(config, draft, run, speed, advanced) {
  return `${intro(config)}
    <div class="workspace">
      <div class="left-column">
        ${operation(config, run, speed)}
        ${summary(config, run)}
        ${trajectory(run)}
      </div>
      ${editor(draft, advanced)}
    </div>`;
}

function scenarioCard(config, stats, isReference) {
  const totalWorkers = config.stages.reduce((total, stage) => total + stage.workers, 0);
  return `
    <section class="panel compare-card ${isReference ? 'reference-card' : 'current-card'}">
      <div class="eyebrow"><span></span> ${isReference ? 'PINNED BASELINE' : 'CURRENT SCENARIO'}</div>
      <h2>${escapeHtml(config.name)}</h2>
      <p>${stats.count} orders · ${config.duration} min arrivals · ${totalWorkers} ${totalWorkers === 1 ? 'worker' : 'workers'}</p>
      <p class="stage-line">${config.stages.map((stage) => `<span>${escapeHtml(stage.name)} <strong>${stage.workers}</strong></span>`).join('')}</p>
    </section>`;
}

function delta(previous, current, kind, comparable) {
  if (!comparable || previous === null || current === null) return '<span class="delta neutral">—</span>';
  if (Math.abs(current - previous) < 0.0001) return '<span class="delta neutral">No change</span>';
  const diff = current - previous;
  const improved = kind === 'rate' ? diff > 0 : diff < 0;
  let value;
  if (kind === 'duration') {
    if (Math.abs(diff) < 0.5) return '<span class="delta neutral">&lt; 1s</span>';
    value = displayDuration(Math.abs(diff));
  } else if (kind === 'rate') {
    value = `${displayDecimal(Math.abs(diff) * 100)} pp`;
  } else {
    value = displayInteger(Math.abs(diff));
  }
  return `<span class="delta ${improved ? 'better' : 'worse'}">${diff > 0 ? '+' : '−'}${value}</span>`;
}

export function comparisonView(config, run, reference, referenceRun, comparable, dirty) {
  const sameSetup = reference && JSON.stringify(reference) === JSON.stringify(config);
  const rows = [
    ['Average time', 'meanTime', 'duration', displayDuration],
    ['P90 time', 'p90', 'duration', displayDuration],
    ['Peak queue', 'maxQueue', 'count', displayInteger],
    ['Within target', 'targetRate', 'rate', displayPrecisePercent],
    ['Overtime', 'overtime', 'duration', displayDuration],
  ];
  return `${intro(config, true)}
    ${dirty ? `<p class="compare-notice unmatched draft-notice">${icon('CircleHelp', 18)} You have unapplied changes in the editor. Comparison uses the applied configuration.</p>` : ''}
    <div class="comparison-grid">
      ${reference ? scenarioCard(reference, referenceRun.stats, true) : `
        <section class="panel compare-card reference-card empty-reference">
          <span class="editor-icon">${icon('Pin', 22)}</span>
          <h2>Pin a baseline</h2><p>Use the current shift as a benchmark to measure upcoming changes.</p>
          <button class="button primary" type="button" data-action="pin">${icon('Pin', 17)} Pin current scenario</button>
        </section>`}
      ${scenarioCard(config, run.stats, false)}
    </div>
    ${reference ? `
      <section class="panel compare-results" aria-labelledby="compare-title">
        <div class="section-head">
          <div><h2 id="compare-title">Impact of change</h2><p>Full-shift results through the last completed order.</p></div>
          <button type="button" class="button secondary compact" data-action="replace" ${sameSetup ? 'disabled' : ''}>${icon('Pin', 16)} Update baseline</button>
        </div>
        <p class="compare-notice ${comparable ? 'matched' : 'unmatched'}">${icon(comparable ? 'Check' : 'CircleHelp', 18)}
          ${comparable ? (sameSetup ? 'Baseline pinned. Apply a change in the simulation to measure its impact.' : 'Paired comparison with the exact same orders, shift duration, and target.') : 'Demand, duration, or target changed. Restore baseline parameters to calculate deltas.'}</p>
        <div class="table-wrapper" tabindex="0" role="region" aria-label="Comparison metrics">
          <table><thead><tr><th scope="col">Metric</th><th scope="col">Baseline</th><th scope="col">Current</th><th scope="col">Delta</th></tr></thead>
          <tbody>${rows.map(([label, key, kind, format]) => `<tr><th scope="row">${label}</th><td>${format(referenceRun.stats[key])}</td><td>${format(run.stats[key])}</td><td>${delta(referenceRun.stats[key], run.stats[key], kind, comparable)}</td></tr>`).join('')}</tbody></table>
        </div>
        ${comparable && !sameSetup ? comparisonChart(Math.max(run.end, referenceRun.end)) : ''}
        <div class="compare-footer">
          <a class="button secondary" href="#simulation">${icon('Settings2', 17)} Adjust operation</a>
          ${!comparable ? `<button type="button" class="button secondary" data-action="restore-inputs">${icon('RotateCcw', 17)} Restore baseline parameters</button>` : ''}
          <button type="button" class="button text-button" data-action="unpin">${icon('Trash2', 16)} Clear baseline</button>
        </div>
      </section>` : ''}
    <dialog id="replace-dialog" aria-labelledby="replace-title">
      <div class="dialog-head"><h2 id="replace-title">Update baseline?</h2><form method="dialog"><button class="icon-button soft" aria-label="Cancel">${icon('X', 20)}</button></form></div>
      <p>The current scenario will become the new starting point for comparison.</p>
      <button type="button" class="button primary" data-action="pin">${icon('Pin', 17)} Confirm update</button>
    </dialog>`;
}

function comparisonChart(end) {
  return `<section class="compare-chart" aria-labelledby="compare-chart-title">
    <div class="section-head">
      <div><h3 id="compare-chart-title">Queue over shift</h3><p>Orders waiting across all stages</p></div>
      <div class="series-legend"><div class="chart-legend reference-legend"><span></span> Baseline</div><div class="chart-legend"><span></span> Current</div></div>
    </div>
    <div class="chart-shell">
      <canvas id="compare-chart" aria-hidden="true"></canvas>
      <div class="chart-tooltip" id="compare-tooltip" hidden></div>
    </div>
    <label class="compare-scrub">
      <span id="compare-timeline-label">Shift timestamp</span><input type="range" id="compare-timeline" aria-labelledby="compare-timeline-label" min="0" max="${end}" step="1" value="0" />
      <span class="compare-readout" id="compare-readout"></span>
    </label>
  </section>`;
}
