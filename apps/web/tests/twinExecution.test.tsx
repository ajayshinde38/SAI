import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TwinExecutionCard from '../src/components/TwinExecutionCard';
import { appendTwinProgress, twinStageStatus, requestTaskAlertPermission, sendTaskCompletionAlert, type TwinExecution } from '../src/utils/twinExecution';

afterEach(() => vi.unstubAllGlobals());
const initial = (): TwinExecution => ({ id: 'task-1', startedAt: Date.now(), state: 'running', events: [] });

describe('Real Digital Twin execution status', () => {
  it('does not invent stage completion from elapsed time and deduplicates heartbeat logs', () => {
    let execution = initial();
    execution = appendTwinProgress(execution, { stage: 'generation', status: 'running', label: 'Still generating', elapsedMs: 300_000 });
    expect(twinStageStatus(execution, 'generation')).toBe('running');
    expect(twinStageStatus(execution, 'validation')).toBe('pending');
    expect(twinStageStatus(execution, 'context')).toBe('pending');
    const duplicate = appendTwinProgress(execution, { ...execution.events[0], elapsedMs: 315_000 });
    expect(duplicate.events).toHaveLength(1);
    expect(appendTwinProgress(execution, { label: 'unstructured text' })).toBe(execution);
    const stopped: TwinExecution = { ...execution, state: 'cancelled' };
    expect(twinStageStatus(stopped, 'generation')).toBe('stopped');
    expect(appendTwinProgress(stopped, { stage: 'generation', status: 'completed', label: 'Late update', elapsedMs: 320_000 })).toBe(stopped);
  });

  it('renders actual status without fake percentage or claims of tool execution', () => {
    const execution = appendTwinProgress(initial(), { stage: 'generation', status: 'running', label: 'Generating your answer', elapsedMs: 1000 });
    const html = renderToStaticMarkup(<TwinExecutionCard execution={execution} onEnableAlert={async () => 'enabled'} />);
    expect(html).toContain('Generating your answer');
    expect(html).toContain('Notify when done');
    expect(html).not.toContain('14%');
    expect(html).not.toContain('Neural Execution');
    const completed = renderToStaticMarkup(<TwinExecutionCard execution={{ ...execution, state: 'completed', finishedAt: Date.now() }} onEnableAlert={async () => 'enabled'} />);
    expect(completed).toContain('Task complete');
    expect(completed).not.toContain('Notify when done');
  });

  it('handles blocked/unsupported alerts honestly and sends only a generic completion alert', async () => {
    vi.stubGlobal('Notification', undefined);
    expect(await requestTaskAlertPermission()).toBe('unavailable');
    expect(sendTaskCompletionAlert('task')).toBe(false);
    const notification = vi.fn(function () { return { close: vi.fn() }; });
    Object.assign(notification, { permission: 'denied', requestPermission: vi.fn() });
    vi.stubGlobal('Notification', notification);
    expect(await requestTaskAlertPermission()).toBe('blocked');
    expect(sendTaskCompletionAlert('task')).toBe(false);
    Object.assign(notification, { permission: 'granted' });
    expect(sendTaskCompletionAlert('task')).toBe(true);
    expect(notification).toHaveBeenCalledWith('Your Digital Twin task is ready', expect.objectContaining({ tag: 'sai-twin-task-task' }));
  });
});
