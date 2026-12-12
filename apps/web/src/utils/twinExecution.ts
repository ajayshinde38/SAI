import { TwinTaskProgressSchema, type TwinTaskProgress } from '@sai/shared';

export interface TwinExecution {
  id: string;
  startedAt: number;
  finishedAt?: number;
  state: 'running' | 'completed' | 'failed' | 'cancelled';
  events: TwinTaskProgress[];
  error?: string;
}
export function appendTwinProgress(execution: TwinExecution, event: unknown): TwinExecution {
  const parsed = TwinTaskProgressSchema.safeParse(event);
  if (!parsed.success || execution.state !== 'running') return execution;
  const last = execution.events.at(-1);
  // Heartbeats update the status without filling the log with duplicate entries.
  if (last?.stage === parsed.data.stage && last?.status === parsed.data.status && last?.label === parsed.data.label) return execution;
  return { ...execution, events: [...execution.events, parsed.data].slice(-40) };
}
export const TWIN_EXECUTION_STAGES = [
  { id: 'context', label: 'Prepare request and available context' },
  { id: 'attachment', label: 'Prepare or analyse attachment' },
  { id: 'generation', label: 'Generate answer and files' },
  { id: 'validation', label: 'Validate downloadable files' },
] as const;

export function twinStageStatus(execution: TwinExecution, stage: string): 'pending' | 'running' | 'completed' | 'stopped' {
  const event = [...execution.events].reverse().find((entry) => entry.stage === stage);
  if (!event) return 'pending';
  if (event.status === 'completed') return 'completed';
  return execution.state === 'running' ? 'running' : 'stopped';
}

export async function requestTaskAlertPermission(): Promise<'enabled' | 'blocked' | 'unavailable'> {
  if (typeof Notification === 'undefined') return 'unavailable';
  try {
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    return permission === 'granted' ? 'enabled' : 'blocked';
  } catch { return 'unavailable'; }
}

export function sendTaskCompletionAlert(id: string): boolean {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const notification = new Notification('Your Digital Twin task is ready', {
      body: 'Return to the chat to view your answer and any downloadable files.',
      icon: '/icons/twin-icon.png', tag: `sai-twin-task-${id}`,
    });
    notification.onclick = () => { window.focus(); notification.close(); };
    return true;
  } catch { return false; }
}
