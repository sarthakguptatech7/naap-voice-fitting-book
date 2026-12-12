import { FIELDS } from './core.mjs';

// A single, local practice task. The answer is checked against a fixed source
// snapshot. The score does not change how the fitting engine interprets input.
export function beginTrial(state,field,delta,startedAt) {
  const order=state.orders.find(o=>o.id==='N001');
  if (!state.demo || state.draft || !order?.demo || !FIELDS.some(f=>f.key===field) ||
      ![-0.5,-0.25,0.25,0.5].includes(delta) ||
      order.measurements[field]+delta < 1 || order.measurements[field]+delta > 100) return null;
  return {
    startedAt, field, delta, original:structuredClone(order),
    existing:state.orders.map(o=>o.id), inputs:{voice:0,text:0,controls:0},
    clarifications:0, errors:0, result:null
  };
}

export function trackTrial(trial,state,source,now) {
  if (!trial || trial.result) return;
  if (source==='speechIssue') {trial.errors++;return;}
  if (Object.hasOwn(trial.inputs,source)) trial.inputs[source]++;
  if (state.needsClarification?.length) trial.clarifications++;
  if (state.lastIntent!=='confirm') return;
  const prev=trial.original;
  const stored=state.orders.find(o=>o.id===prev.id);
  const job=state.orders.find(o=>o.id===state.selectedOrderId);
  const checks={
    source:!!stored && stored.version===prev.version && stored.status===prev.status &&
      stored.notes===prev.notes && stored.dueDate===prev.dueDate &&
      stored.customer===prev.customer && FIELDS.every(f=>stored.measurements[f.key]===prev.measurements[f.key]),
    separate:!!job && !trial.existing.includes(job.id) && job.customer===prev.customer &&
      job.copiedFrom?.orderId===prev.id && job.copiedFrom?.version===prev.version,
    value:job?.measurements[trial.field]===prev.measurements[trial.field]+trial.delta,
    rest:!!job && FIELDS.filter(f=>f.key!==trial.field).every(f=>job.measurements[f.key]===prev.measurements[f.key])
  };
  trial.result={checks,matched:Object.values(checks).every(Boolean),
    order:job?.id,seconds:Math.max(0,Math.round((now-trial.startedAt)/100)/10)};
}
