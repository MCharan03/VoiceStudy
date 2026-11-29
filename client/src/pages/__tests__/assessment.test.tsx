// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AssessmentPage } from '../Assessment';

describe('assessment page', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('explains the missing study setup instead of crashing', async () => {
    render(
      <MemoryRouter initialEntries={['/assess']}>
        <Routes>
          <Route path="/assess" element={<AssessmentPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'No study session yet' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /set up a session/i })).toBeInTheDocument();
  });
});
