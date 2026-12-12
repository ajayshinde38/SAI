import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ProfilePatchSchema } from '@sai/shared';
import { normalizeProfileTimezone, profileTimezones } from '../src/utils/profilePreferences';
import { TermsPage, PrivacyPage, CrisisPage } from '../src/pages/LegalPages';

describe('Profile preferences and privacy information', () => {
  it('defaults to India, handles its legacy alias, and rejects invalid timezone values at the API boundary', () => {
    expect(normalizeProfileTimezone(null)).toBe('Asia/Kolkata');
    expect(normalizeProfileTimezone('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(normalizeProfileTimezone('Europe/London')).toBe('Europe/London');
    expect(profileTimezones()[0]).toBe('Asia/Kolkata');
    expect(ProfilePatchSchema.safeParse({ timezone: 'not-a-timezone' }).success).toBe(false);
    expect(ProfilePatchSchema.safeParse({ timezone: 'Asia/Kolkata', language: 'en' }).success).toBe(true);
  });

  it('publishes the supplied operator and contact without unsupported privacy guarantees', () => {
    const render = (page: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{page}</MemoryRouter>);
    const privacy = render(<PrivacyPage />);
    const terms = render(<TermsPage />);
    for (const html of [privacy, terms]) {
      expect(html).toContain('Dhanurdharah Utopian Tech Pvt Ltd');
      expect(html).toContain('mailto:ashey@kaalquant.com');
    }
    expect(privacy).not.toContain('does not use your camera or collect facial data');
    expect(privacy).toContain('not end-to-end encrypted');
    expect(privacy).toContain('phased commencement');
    const crisis = render(<CrisisPage />);
    expect(crisis).toContain('tel:+9114416?oai_link_source=model_response_hotline');
    expect(crisis).toContain('tel:112');
    expect(crisis).not.toContain('1-800-891-4416');
  });
});
