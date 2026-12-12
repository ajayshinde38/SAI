import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Circle, Clock, Loader2, Terminal, CircleAlert } from 'lucide-react';
import { TWIN_EXECUTION_STAGES, twinStageStatus } from '../utils/twinExecution';

export default function TwinExecutionCard({ execution, onEnableAlert }) {
  const [now, setNow] = useState(Date.now());
  const [alert, setAlert] = useState('off');
  const running = execution.state === 'running';
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [running]);
  const elapsed = Math.max(0, ((execution.finishedAt ?? now) - execution.startedAt) / 1000);
  const last = execution.events.at(-1);
  const status = execution.state === 'completed' ? 'Your result is ready.'
    : execution.state === 'failed' ? execution.error || 'The task could not finish. Please retry.'
      : execution.state === 'cancelled' ? execution.error || 'Task stopped.'
        : last?.label || 'Connecting and preparing your task…';
  const stages = TWIN_EXECUTION_STAGES.filter((stage) => stage.id !== 'attachment' || execution.events.some((event) => event.stage === 'attachment'));
  return <section className="w-full min-w-0 mb-4 rounded-2xl border border-cyan-400/25 bg-[#080d1c]/90 p-4 shadow-xl space-y-4" aria-label="Digital Twin task status">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest uppercase text-cyan-300">
        {running ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none" /> : execution.state === 'completed' ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}
        {running ? 'Live Twin task' : execution.state === 'completed' ? 'Task complete' : execution.state === 'cancelled' ? 'Task stopped' : 'Task failed'}
      </div>
      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-white/60"><Clock size={11} />{Math.floor(elapsed / 60)}m {Math.floor(elapsed % 60)}s</span>
    </div>
    <div className="h-1 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-label="Task activity" aria-valuemin={0} aria-valuemax={100} aria-valuenow={execution.state === 'completed' ? 100 : undefined}>
      <div className={running ? 'twin-task-indeterminate' : 'h-full w-full bg-cyan-300/60'} />
    </div>
    <p className="text-sm text-white/90" role="status" aria-live="polite">{status}</p>
    {running && <div className="rounded-xl border border-cyan-300/15 bg-cyan-300/5 p-3 flex items-center justify-between flex-wrap gap-3">
      <p className="text-[11px] text-white/65 flex-1 min-w-40">
        {alert === 'enabled' ? 'Completion alert enabled for this task. Keep this page open.'
          : alert === 'blocked' ? 'Your browser blocked alerts. The result will appear here.'
            : alert === 'unavailable' ? 'Browser alerts are unavailable. The result will appear here.'
              : 'Longer tasks take time. Keep this page open; a completion alert is optional.'}
      </p>
      {alert === 'off' || alert === 'requesting' ? <button type="button" disabled={alert === 'requesting'}
        className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/35 px-2 py-1 text-[11px] text-cyan-200 cursor-pointer disabled:opacity-40"
        onClick={async () => {
          setAlert('requesting');
          try { setAlert(await onEnableAlert(execution.id)); } catch { setAlert('unavailable'); }
        }}><Bell size={12} />{alert === 'requesting' ? 'Requesting…' : 'Notify when done'}</button> : null}
    </div>}
    <ol className="space-y-2">
      {stages.map((stage) => {
        const state = twinStageStatus(execution, stage.id);
        return <li key={stage.id} className={`flex items-center gap-2 text-xs ${state === 'completed' ? 'text-emerald-200' : state === 'running' ? 'text-white' : 'text-white/40'}`}>
          {state === 'completed' ? <CheckCircle2 size={14} /> : state === 'running' ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none" /> : <Circle size={14} />}
          {stage.label}<span className="sr-only"> · {state}</span>
        </li>;
      })}
    </ol>
    <details className="text-[11px] text-white/55">
      <summary className="inline-flex items-center gap-1 cursor-pointer"><Terminal size={12} />Activity log · {execution.events.length} events</summary>
      <ol className="mt-2 space-y-1 max-h-36 overflow-auto font-mono">
        {execution.events.map((event, index) => <li key={index}><span className="text-cyan-200/70">[{(event.elapsedMs / 1000).toFixed(1)}s]</span> {event.label}</li>)}
        {!execution.events.length && <li>Waiting for server stage updates.</li>}
      </ol>
    </details>
    <p className="text-[10px] text-white/35">Stages follow server events. Generation has no measurable percentage or guaranteed finish time.</p>
  </section>;
}
