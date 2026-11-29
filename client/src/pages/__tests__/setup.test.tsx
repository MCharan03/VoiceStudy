// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { SetupPage } from '../Setup';

const renderSetup = () =>
  render(
    <MemoryRouter initialEntries={['/setup']}>
      <Routes>
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/assess" element={<p>Assess route reached</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('study setup', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('accepts any free-text subject and navigates to the assessment', async () => {
    const user = userEvent.setup();
    renderSetup();

    await user.type(screen.getByLabelText('Subject'), 'Economics');
    await user.type(screen.getByLabelText('Topic you studied'), 'Demand and supply');
    await user.click(screen.getByRole('button', { name: 'Start voice assessment' }));

    expect(await screen.findByText('Assess route reached')).toBeInTheDocument();
  });

  it('shows accessible validation instead of starting an empty session', async () => {
    const user = userEvent.setup();
    renderSetup();

    await user.click(screen.getByRole('button', { name: 'Start voice assessment' }));
    expect(
      await screen.findByText(/Enter the subject you are studying/i),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('Subject'), 'Physics');
    await user.click(screen.getByRole('button', { name: 'Start voice assessment' }));
    expect(await screen.findByText(/Enter the topic you studied/i)).toBeInTheDocument();
  });

  it('carries optional study material into the session config', async () => {
    const user = userEvent.setup();
    renderSetup();

    await user.type(screen.getByLabelText('Subject'), 'Biology');
    await user.type(screen.getByLabelText('Topic you studied'), 'Photosynthesis');
    await user.type(
      screen.getByLabelText(/Study material/i),
      'Photosynthesis converts light energy into chemical energy.',
    );
    await user.click(screen.getByRole('button', { name: 'Start voice assessment' }));

    expect(await screen.findByText('Assess route reached')).toBeInTheDocument();
    const stored = JSON.parse(
      window.localStorage.getItem('voicestudy.active-config.v1') ?? '{}',
    ) as { materialText?: string; subject?: string };
    expect(stored.subject).toBe('Biology');
    expect(stored.materialText).toContain('light energy');
  });
});
