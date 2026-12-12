import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MaslowMatrixCard from '../src/components/MaslowMatrixCard.jsx';

describe('Maslow triangle', () => {
  it('shows all eight levels and highlights only the best-supported need', () => {
    const html = renderToStaticMarkup(<MaslowMatrixCard maslow8={null} maslowFactors={{
      belonging_love: { relationships: { score: 38, confidence: 18 }, friendship: { score: 35, confidence: 20 } },
    }} />);
    expect(html.match(/<polygon /g)).toHaveLength(8);
    expect(html.match(/data-highlighted="true"/g)).toHaveLength(1);
    expect(html).toContain('data-need="belonging_love" data-highlighted="true"');
    expect(html).toContain('Limited evidence');
    expect(html).toContain('Relationships');
    expect(html).toContain('Friendship');
  });

  it('keeps the full framework without inventing a highlighted need when no evidence exists', () => {
    const html = renderToStaticMarkup(<MaslowMatrixCard maslow8={null} maslowFactors={null} />);
    expect(html.match(/<polygon /g)).toHaveLength(8);
    expect(html).not.toContain('data-highlighted="true"');
    expect(html).toContain('Not enough conversational evidence');
  });
});
