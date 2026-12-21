import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import Landing from '../pages/Landing';
import Browse from '../pages/Browse';
import Wallet from '../pages/Wallet';
import Outcomes from '../pages/Outcomes';
import Sessions from '../pages/Sessions';
import UserCard from '../components/UserCard';
import { AuthContext } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { SocketContext } from '../context/SocketContext';
import { usersApi, creditsApi, sessionsApi, mentorshipsApi } from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    usersApi: { browse: vi.fn(), recommendations: vi.fn(), outcomes: vi.fn() },
    creditsApi: { wallet: vi.fn() },
    sessionsApi: {
      list: vi.fn(), confirm: vi.fn(), dispute: vi.fn(), updateStatus: vi.fn(),
    },
    mentorshipsApi: { list: vi.fn() },
  };
});

const me = {
  _id: 'me', name: 'Demo Student', role: 'student', creditBalance: 3,
  skillsOffered: [{ name: 'React' }], skillsWanted: [{ name: 'Guitar' }],
};
const socketValue = {
  onlineIds: new Set(), unreadNotifications: 0, unreadMessages: 0,
  refreshCounts: vi.fn(), setUnreadNotifications: vi.fn(), setUnreadMessages: vi.fn(),
};
const wrap = (ui, user = me) => render(
  <MemoryRouter>
    <AuthContext.Provider value={{ user, loading: false, refreshUser: vi.fn() }}>
      <ToastProvider>
        <SocketContext.Provider value={socketValue}>{ui}</SocketContext.Provider>
      </ToastProvider>
    </AuthContext.Provider>
  </MemoryRouter>,
);

const perfectStudent = {
  _id: 'u2', name: 'Kabir Singh', college: 'Pune Pilot College', bio: '', experience: '',
  avatarUrl: '', matchPercentage: 95, matchedSkills: ['Guitar'], matchReasons: [],
  isPerfectSwap: true,
  reciprocalSkills: { theyTeachYou: ['Guitar'], youTeachThem: ['React'] },
  averageRating: 4.8, ratingCount: 12, completedExchangesCount: 9,
  profileCompletion: 90, isOnline: false, socialLinks: {},
  skillsOffered: [{ name: 'Guitar', category: 'Music', level: 'Advanced' }],
  skillsWanted: [{ name: 'React', category: 'Programming', level: 'Beginner' }],
};

describe('Landing vision', () => {
  afterEach(() => vi.restoreAllMocks());
  test('tagline, pillar order Core/Growth/Expansion, journey, student-first CTA', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        stats: { students: 8, successfulExchanges: 3, completedSessions: 4, projectsCompleted: 2 },
      }),
    })));
    const { container } = wrap(<Landing />, null);
    expect(screen.getByRole('heading', {
      name: 'Learn something. Teach something. Build something.',
    })).toBeInTheDocument();
    expect(screen.getByText(/student-powered skill exchange/i)).toBeInTheDocument();
    expect(screen.getByText(/starting in Pune/i)).toBeInTheDocument();
    const text = container.textContent;
    const core = text.indexOf('Student Skill Exchange');
    const growth = text.indexOf('Collaborative Learning Projects');
    const expansion = text.indexOf('Real-World Opportunities');
    expect(core).toBeGreaterThan(-1);
    expect(core).toBeLessThan(growth);
    expect(growth).toBeLessThan(expansion);
    expect(screen.getByText('Core')).toBeInTheDocument();
    expect(screen.getByText('Growth')).toBeInTheDocument();
    expect(screen.getByText(/Expansion · optional extension/)).toBeInTheDocument();
    for (const step of [
      'Discover complementary students',
      'Exchange knowledge using skill credits',
      'Build projects together',
      'Solve real-world challenges',
      'Build verified experience',
    ]) expect(screen.getByText(step)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Join as a student' }))
      .toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: /Register your organisation/ }))
      .toHaveAttribute('href', '/register?type=organisation');
    expect(await screen.findByText('students exchanging')).toBeInTheDocument();
    expect(screen.getByText('sessions completed')).toBeInTheDocument();
    expect(screen.getByText('projects built')).toBeInTheDocument();
  });
});

describe('Perfect Swap card + Discover filters', () => {
  beforeEach(() => {
    usersApi.recommendations.mockResolvedValue({ users: [] });
    usersApi.browse.mockResolvedValue({
      users: [perfectStudent], total: 1, pages: 1, page: 1, count: 1,
    });
  });

  test('UserCard shows Perfect Swap badge, reciprocal line and matched chips', () => {
    const { container } = wrap(<UserCard student={perfectStudent} currentUser={me} />);
    expect(screen.getByText(/Perfect Swap/)).toBeInTheDocument();
    expect(screen.getByText(/You teach React ↔ They teach Guitar/)).toBeInTheDocument();
    expect(screen.getByText('Can teach')).toBeInTheDocument();
    expect(screen.getByText('Wants to learn')).toBeInTheDocument();
    expect(container.querySelectorAll('.skill-tag.matched')).toHaveLength(2);
  });

  test('Perfect swaps only toggle and Perfect swaps first sort reach the API', async () => {
    wrap(<Browse />);
    expect(await screen.findByText('Kabir Singh')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Perfect swaps only/));
    await waitFor(() => expect(usersApi.browse).toHaveBeenCalledWith(
      expect.objectContaining({ perfectSwap: true })));
    await userEvent.selectOptions(screen.getByLabelText(/Sort by/), 'perfectSwap');
    await waitFor(() => expect(usersApi.browse).toHaveBeenCalledWith(
      expect.objectContaining({ sort: 'perfectSwap', perfectSwap: true })));
  });
});

describe('Wallet rules + fairness', () => {
  test('renders plain-language rules, fairness nudge and explained ledger', async () => {
    creditsApi.wallet.mockResolvedValue({
      wallet: { balance: 2, totalEarned: 4, totalSpent: 5, hoursTaught: 2, hoursLearned: 7 },
      rules: {
        creditsPerHour: 1, welcomeGrant: 2, autoConfirmHours: 72,
        dailyEarnCap: 6, weeklyEarnCap: 20, pairDailyCap: 4, noCashValue: true,
      },
      fairness: { hoursTaught: 2, hoursLearned: 7, creditsEarned: 4, creditsSpent: 5 },
      transactions: [{
        _id: 't1', type: 'earn', amount: 1, balanceAfter: 2,
        counterparty: { name: 'Priya Sharma' },
        note: 'React session confirmed by Priya',
        createdAt: new Date().toISOString(),
      }],
      page: 1, pages: 1,
    });
    wrap(<Wallet />);
    expect(await screen.findByText(/Teach 1 hour = earn 1 credit/)).toBeInTheDocument();
    expect(screen.getByText(/Welcome grant:/)).toBeInTheDocument();
    expect(screen.getByText(/auto-confirm after 72 hours/)).toBeInTheDocument();
    expect(screen.getByText(/up to 6 credits earned per day/)).toBeInTheDocument();
    expect(screen.getByText(/No cash value:/)).toBeInTheDocument();
    expect(screen.getByText(/cannot be bought, sold or cashed out/)).toBeInTheDocument();
    expect(screen.getByText('Hours taught')).toBeInTheDocument();
    expect(screen.getByText(/teaching a session/)).toBeInTheDocument(); // gentle nudge
    expect(screen.getByText(/with Priya Sharma/)).toBeInTheDocument();
    expect(screen.getByText('React session confirmed by Priya')).toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();
  });
});

describe('My Outcomes', () => {
  test('renders summary, learning/teaching skills and verified timeline', async () => {
    usersApi.outcomes.mockResolvedValue({
      summary: {
        sessionsCompleted: 5, hoursTaught: 3, hoursLearned: 4, exchangesCompleted: 2,
        projectsJoined: 2, projectsCompleted: 1, portfolioItems: 2,
        endorsementsReceived: 1, verifiedRecords: 3, creditsEarned: 3,
        creditsSpent: 4, creditsBalance: 1, exchangeBalanceHours: -1,
      },
      skillsLearning: [{ skill: 'Guitar', sessions: 4, hours: 4, goalsTotal: 3, goalsDone: 2 }],
      skillsTeaching: [{ skill: 'React', learners: 2, hours: 3, averageRating: 5 }],
      timeline: [{
        type: 'session', title: 'Taught React basics',
        description: 'Confirmed by Priya Sharma', date: new Date().toISOString(),
      }],
    });
    wrap(<Outcomes />);
    expect(await screen.findByText('Sessions completed')).toBeInTheDocument();
    expect(screen.getByText('Verified experience records')).toBeInTheDocument();
    expect(screen.getByText('Guitar')).toBeInTheDocument();
    expect(screen.getByText(/goals 2\/3/)).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText(/2 learners · 3h taught/)).toBeInTheDocument();
    expect(screen.getByText('Taught React basics')).toBeInTheDocument();
    expect(screen.getByText(/Confirmed by Priya Sharma/)).toBeInTheDocument();
  });

  test('empty outcomes invite a first swap', async () => {
    usersApi.outcomes.mockResolvedValue({
      summary: {}, skillsLearning: [], skillsTeaching: [], timeline: [],
    });
    wrap(<Outcomes />);
    expect(await screen.findByText(/Your outcomes start with one swap/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Discover students' }).length)
      .toBeGreaterThan(0);
  });
});

describe('Session confirmation + dispute', () => {
  const base = {
    durationHours: 1, mode: 'online',
    scheduledAt: new Date(Date.now() - 3600000).toISOString(),
    mentorship: { skill: 'React' },
  };
  beforeEach(() => {
    mentorshipsApi.list.mockResolvedValue({ mentorships: [] });
    sessionsApi.confirm.mockResolvedValue({ success: true });
    sessionsApi.dispute.mockResolvedValue({ success: true });
    sessionsApi.list.mockResolvedValue({
      sessions: [
        {
          ...base, _id: 's1', topic: 'Guitar chords', status: 'awaiting_confirmation',
          teacher: { _id: 'u2', name: 'Kabir Singh' }, learner: { _id: 'me', name: 'Demo' },
        },
        {
          ...base, _id: 's2', topic: 'React hooks', status: 'awaiting_confirmation',
          teacher: { _id: 'me', name: 'Demo' }, learner: { _id: 'u3', name: 'Priya Sharma' },
        },
        {
          ...base, _id: 's3', topic: 'Figma basics', status: 'disputed',
          disputeReason: 'Session never happened',
          teacher: { _id: 'u4', name: 'Ananya' }, learner: { _id: 'me', name: 'Demo' },
        },
      ],
    });
  });

  test('learner can confirm or dispute; teacher waits; disputed is frozen', async () => {
    wrap(<Sessions />);
    expect(await screen.findByText('Guitar chords')).toBeInTheDocument();
    expect(screen.getByText(/Confirm it to release their credits/)).toBeInTheDocument();
    expect(screen.getByText(/Waiting for learner confirmation — your credits release/))
      .toBeInTheDocument();
    expect(screen.getByText(/credits are frozen/)).toBeInTheDocument();
    expect(screen.getByText(/Session never happened/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Confirm & release credits' }));
    await waitFor(() => expect(sessionsApi.confirm).toHaveBeenCalledWith('s1'));

    await userEvent.click(screen.getByRole('button', { name: 'Dispute' }));
    expect(screen.getByText('Dispute this session?')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Reason/), 'Teacher did not show up');
    await userEvent.click(screen.getByRole('button', { name: 'Raise dispute' }));
    await waitFor(() => expect(sessionsApi.dispute)
      .toHaveBeenCalledWith('s1', 'Teacher did not show up'));
  });
});
