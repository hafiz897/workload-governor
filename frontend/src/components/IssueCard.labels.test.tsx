import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { IssueCard } from './IssueCard';

const baseProps = {
  id: 'issue-42',
  org: 'stellar-org',
  title: 'Fix ledger indexing delay',
  status: 'open' as const,
};

describe('IssueCard label disclosure', () => {
  it('shows all labels without a disclosure when the list is short', () => {
    render(<IssueCard {...baseProps} labels={['bug', 'indexer', 'good first issue']} />);

    expect(screen.getByText('bug')).toBeTruthy();
    expect(screen.getByText('good first issue')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /more issue labels/i })).toBeNull();
  });

  it('limits the preview and reveals every hidden label on request', async () => {
    render(<IssueCard {...baseProps} labels={['bug', 'indexer', 'backend', 'urgent', 'help wanted']} />);

    expect(screen.getByText('bug')).toBeTruthy();
    expect(screen.queryByText('urgent')).toBeNull();
    const disclosure = screen.getByRole('button', { name: 'Show 2 more issue labels' });
    expect(disclosure.getAttribute('aria-expanded')).toBe('false');

    await userEvent.setup().click(disclosure);

    expect(screen.getByText('urgent')).toBeTruthy();
    expect(screen.getByText('help wanted')).toBeTruthy();
    expect(disclosure.getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps focus on the disclosure and the issue action available when collapsed', async () => {
    const user = userEvent.setup();
    render(<IssueCard {...baseProps} labels={['one', 'two', 'three', 'four']} />);
    const disclosure = screen.getByRole('button', { name: 'Show 1 more issue label' });

    await user.click(disclosure);
    const collapse = screen.getByRole('button', { name: 'Show fewer issue labels' });
    await user.click(collapse);

    expect(document.activeElement).toBe(collapse);
    expect(screen.queryByText('four')).toBeNull();
    expect(screen.getByRole('button', { name: 'Apply for issue: Fix ledger indexing delay' })).toBeTruthy();
  });
});
