import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, afterEach } from 'vitest';
import ProjectCard from '../components/ProjectCard';
import CommunityCard from '../components/CommunityCard';
import SessionCard from '../components/SessionCard';
import WalletSummary from '../components/WalletSummary';
import StatsBar from '../components/StatsBar';

const wrap = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('ProjectCard', () => {
  test('shows status, skills, roles, team size and task progress', () => {
    wrap(<ProjectCard project={{
      _id: 'p1', title: 'Website for a local bakery', category: 'Programming',
      description: 'Designer + developer build a real site.', status: 'in-progress',
      skillsNeeded: ['React', 'UI Design'], rolesNeeded: ['UI Designer'],
      maxTeamSize: 4, members: [{ user: 'u1' }, { user: 'u2' }],
      tasks: [{ status: 'done' }, { status: 'doing' }],
      owner: { _id: 'u1', name: 'Demo Student', avatarUrl: '' },
    }} />);
    expect(screen.getByText('Website for a local bakery')).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText(/Roles needed:/)).toBeInTheDocument();
    expect(screen.getByText(/2\/4 on team/)).toBeInTheDocument();
    expect(screen.getByText(/1\/2 tasks done/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View project' })).toHaveAttribute('href', '/projects/p1');
  });
});

describe('CommunityCard', () => {
  test('shows verified badge and membership state', () => {
    wrap(<CommunityCard isMember community={{
      _id: 'c1', name: 'Frigga Coding Club', institution: 'Frigga Institute',
      description: 'Weekly skill-sharing.', type: 'club', isVerified: true,
      members: [{ user: 'u1' }, { user: 'u2' }, { user: 'u3' }],
    }} />);
    expect(screen.getByText('Frigga Coding Club')).toBeInTheDocument();
    expect(screen.getByText(/Verified/)).toBeInTheDocument();
    expect(screen.getByText(/3 members/)).toBeInTheDocument();
    expect(screen.getByText('You are a member')).toBeInTheDocument();
  });

  test('unverified community shows no verified badge', () => {
    wrap(<CommunityCard community={{
      _id: 'c2', name: 'Design Circle', institution: '', description: '',
      type: 'campus', isVerified: false, members: [],
    }} />);
    expect(screen.queryByText(/✓ Verified/)).not.toBeInTheDocument();
  });
});

describe('SessionCard', () => {
  test('shows topic, credit cost and who teaches', () => {
    wrap(<SessionCard
      currentUserId="u1"
      session={{
        _id: 's1', topic: 'React hooks', status: 'confirmed', durationHours: 1.5,
        mode: 'online', scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        teacher: { _id: 'u1', name: 'Demo Student', avatarUrl: '' },
        learner: { _id: 'u2', name: 'Priya Sharma', avatarUrl: '' },
        mentorship: { skill: 'React' },
      }}
    />);
    expect(screen.getByText('React hooks')).toBeInTheDocument();
    expect(screen.getByText(/You teach/)).toBeInTheDocument();
    expect(screen.getByText(/1\.5 credits on completion/)).toBeInTheDocument();
    expect(screen.getByText(/with Priya Sharma/)).toBeInTheDocument();
  });
});

describe('WalletSummary', () => {
  test('explains the credit economy and shows totals', () => {
    wrap(<WalletSummary wallet={{
      balance: 3.5, totalEarned: 2.5, totalSpent: 1, hoursTaught: 2.5, hoursLearned: 1,
    }} />);
    expect(screen.getByText('3.5')).toBeInTheDocument();
    expect(screen.getByText(/Teach for an hour to earn 1 credit/)).toBeInTheDocument();
    expect(screen.getByText('Earned 2.5')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View wallet/ })).toHaveAttribute('href', '/wallet');
  });
});

describe('StatsBar', () => {
  afterEach(() => vi.restoreAllMocks());
  test('renders live outcome metrics from the API', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        stats: {
          students: 8, successfulExchanges: 1, completedSessions: 1, learningHours: 1,
          projectsCreated: 2, projectsCompleted: 1, portfolioItems: 2,
          communities: 2, events: 2, creditsCirculated: 1,
        },
      }),
    })));
    wrap(<StatsBar />);
    expect(await screen.findByText('students exchanging')).toBeInTheDocument();
    expect(screen.getByText('exchanges completed')).toBeInTheDocument();
    expect(screen.getByText('sessions completed')).toBeInTheDocument();
    expect(screen.getByText('projects built')).toBeInTheDocument();
    expect(screen.getByText('credits circulated')).toBeInTheDocument();
  });
});
