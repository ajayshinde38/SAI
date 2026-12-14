import DOMPurify from 'dompurify';
import { marked } from 'marked';

marked.setOptions({
  gfm: true,
  breaks: true,
});

export function sanitizeTwinText(text) {
  if (!text) return '';
  let out = typeof text === 'string' ? text : String(text);
  out = out.replace(
    /\[([^\]]+)\]\((?:https?:\/\/[^/]+|\/api\/v1\/twin)?\/sessions\/[^/]+\/files\/([^)\s]+)\)/gi,
    (_, label, filename) => `**${decodeURIComponent(filename || label)}**`
  );
  out = out.replace(
    /(?:https?:\/\/[^\s)>]+|\/api\/v1\/twin)?\/sessions\/[^/\s)>]+\/files\/([^\s)>]+)/gi,
    (_, filename) => `**${decodeURIComponent(filename.replace(/[,.;]+$/, ''))}**`
  );
  out = out.replace(/https?:\/\/65\.2\.37\.177:8000[^\s)>]*/gi, '');
  out = out.replace(/https?:\/\/localhost:4000\/api\/v1\/twin[^\s)>]*/gi, '');
  out = out.replace(/\bat\s+\*\*/gi, 'at **');
  out = out.replace(/\s{2,}/g, ' ');
  return out.trim();
}

export function renderMarkdown(text) {
  if (!text) return '';
  const cleaned = sanitizeTwinText(typeof text === 'string' ? text : String(text));
  try {
    const html = marked.parse(cleaned.replaceAll('_/\\_', '&#95;/&#92;&#95;'));
    return typeof window !== 'undefined' ? DOMPurify.sanitize(String(html)) : String(html);
  } catch (err) {
    console.warn('Markdown parsing error:', err);
    return typeof window !== 'undefined' ? DOMPurify.sanitize(cleaned) : cleaned;
  }
}
