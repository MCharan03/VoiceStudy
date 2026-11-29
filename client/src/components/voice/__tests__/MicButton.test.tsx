// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MicButton } from '../MicButton';

describe('microphone button', () => {
  it('starts in an idle state and calls the click handler', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<MicButton listening={false} onClick={onClick} />);

    const button = screen.getByRole('button', { name: 'Start answering with your voice' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/tap the microphone to answer/i)).toBeInTheDocument();

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('exposes a clear listening state for screen readers', () => {
    render(<MicButton listening onClick={() => {}} />);

    const button = screen.getByRole('button', {
      name: /stop listening\. your spoken answer is kept/i,
    });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/listening… speak naturally/i)).toBeInTheDocument();
  });

  it('disables the control when requested', () => {
    render(<MicButton listening={false} disabled onClick={() => {}} />);
    expect(screen.getByRole('button', { name: 'Start answering with your voice' })).toBeDisabled();
  });
});
