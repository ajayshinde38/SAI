import React from 'react';
import { parseTwinTask } from '@sai/shared';
import { renderMarkdown } from '../utils/markdown';
import TwinExecutionCard from './TwinExecutionCard';

function download(file) {
  let blob;
  if (file.encoding === 'base64') {
    const binary = atob(file.content);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    blob = new Blob([bytes], { type: file.mimeType || 'application/octet-stream' });
  } else {
    blob = new Blob([file.content], { type: file.mimeType || 'application/octet-stream' });
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function TwinTaskResult({ content, pending, execution, onEnableAlert }) {
  const task = parseTwinTask(content || '');


  return (
    <>
      {execution && <TwinExecutionCard execution={execution} onEnableAlert={onEnableAlert} />}
      {pending && !content && !execution && <p className="text-xs text-white/60" role="status">Digital Twin is replying…</p>}

      {!execution && task?.steps?.length > 0 && (
        <details
          style={{
            background: 'rgba(0,255,204,0.04)',
            border: '1px solid rgba(0,255,204,0.18)',
            borderRadius: 10,
            padding: 10,
            marginBottom: 12,
          }}
        >
          <summary style={{ cursor: 'pointer', fontSize: 12, color: '#67e8f9' }}>
            Work completed · {task.steps.length} steps ·{' '}
            {(task.steps.at(-1).elapsedMs / 1000).toFixed(1)}s
          </summary>
          <ol style={{ paddingLeft: 18, marginTop: 8, fontSize: 12, color: '#cbd5e1' }}>
            {task.steps.map((step, index) => (
              <li key={index}>
                {step.label} · {(step.elapsedMs / 1000).toFixed(1)}s
              </li>
            ))}
          </ol>
        </details>
      )}

      {(task?.message || content) && (
        <div
          className="markdown-body"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(task?.message || content || '') }}
        />
      )}

      {task?.files?.map((file) => (
        <div
          key={file.name}
          style={{
            marginTop: 12,
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 12,
            padding: 12,
          }}
        >
          <button
            type="button"
            onClick={() => download(file)}
            style={{
              color: '#67e8f9',
              cursor: 'pointer',
              background: 'none',
              border: 'none',
              fontWeight: 600,
            }}
          >
            ↓ Download {file.name}
          </button>
          {file.encoding === 'base64' ? (
            <p style={{ marginTop: 6, fontSize: 11, color: '#9ca3af' }}>
              Editable binary file · {Math.round((file.content.length * 3) / 4 / 1024).toLocaleString()} KB
            </p>
          ) : (
            <details style={{ marginTop: 8, fontSize: 11, color: '#9ca3af' }}>
              <summary style={{ cursor: 'pointer' }}>
                View file source · {new TextEncoder().encode(file.content).length.toLocaleString()} bytes
              </summary>
              <pre
                style={{
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  maxHeight: 250,
                  overflow: 'auto',
                  marginTop: 8,
                }}
              >
                {file.content}
              </pre>
            </details>
          )}
        </div>
      ))}
    </>
  );
}
