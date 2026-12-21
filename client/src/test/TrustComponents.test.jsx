import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import VerifiedBadge from '../components/VerifiedBadge';

describe('ConfirmDialog', () => {
  it('renders title/message and fires confirm and cancel', () => {
    const onConfirm = vi.fn(); const onCancel = vi.fn();
    render(<ConfirmDialog open title="Cancel your request?" message="They will be notified."
      confirmLabel="Cancel request" danger onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('Cancel your request?')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Cancel request'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
  it('renders nothing when closed', () => {
    render(<ConfirmDialog open={false} title="Hidden" onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('shows heading, message and action link', () => {
    render(<MemoryRouter><EmptyState icon="🔍" title="No students match"
      message="Try different filters." actionLabel="Explore students" actionTo="/browse" /></MemoryRouter>);
    expect(screen.getByText('No students match')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore students' })).toHaveAttribute('href', '/browse');
  });
});

describe('VerifiedBadge', () => {
  it('shows verified swap count with explanation tooltip', () => {
    render(<VerifiedBadge count={3} />);
    const badge = screen.getByText(/3 verified swaps/);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute('title', expect.stringContaining('Verified completed exchanges'));
  });
  it('hides itself when there are no verified swaps', () => {
    const { container } = render(<VerifiedBadge count={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ConfirmDialog audit fixes', () => {
  it('focuses Cancel (not the danger confirm) on open for danger dialogs', () => {
    render(<ConfirmDialog open title="Delete photo?" message="Gone forever."
      confirmLabel="Delete" danger onConfirm={() => {}} onCancel={() => {}} />);
    expect(document.activeElement).toBe(screen.getByText('Cancel'));
  });
  it('ignores Escape while busy', () => {
    const onCancel = vi.fn();
    render(<ConfirmDialog open busy title="Working" message="Wait"
      confirmLabel="Go" onConfirm={() => {}} onCancel={onCancel} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).not.toHaveBeenCalled();
  });
});
