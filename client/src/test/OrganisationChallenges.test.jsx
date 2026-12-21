import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, afterEach } from 'vitest';
import ChallengeCard from '../components/ChallengeCard';
import {
  CompensationBadge, ApplicationStatusBadge, VerificationBanner,
} from '../components/ChallengeBadges';
import Register from '../pages/Register';
import StatsBar from '../components/StatsBar';
import { AuthContext } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

const wrap = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);
const baseChallenge = {
  _id: 'ch1', title: 'Ordering page for a bakery', category: 'Programming',
  problemDescription: 'Customers cannot order online yet.',
  requiredSkills: ['React', 'UI Design'], status: 'open',
  deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
  teamSize: 3, teamMembers: [{ student: 's1' }],
  location: { city: 'Pune', area: 'Kothrud', mode: 'hybrid' },
  eligibility: 'pilot-college', pilotCollege: 'Frigga Institute',
  certificateOffered: true, certificateIssuer: 'Sunrise Bakery',
  organisation: {
    _id: 'org1', name: 'Owner',
    organisation: { name: 'Sunrise Bakery', type: 'small-business', verificationStatus: 'verified' },
  },
};

describe('ChallengeCard compensation + trust badges', () => {
  test('paid challenge shows prominent Paid ₹ badge, verified org, pilot tag', () => {
    wrap(<ChallengeCard challenge={{ ...baseChallenge, compensation: { type: 'paid', amount: 5000 } }} />);
    expect(screen.getByText(/Paid ₹5,000/)).toBeInTheDocument();
    expect(screen.getByText('Sunrise Bakery')).toBeInTheDocument();
    expect(screen.getByText(/Verified organisation/)).toBeInTheDocument();
    expect(screen.getByText(/Pilot college: Frigga Institute/)).toBeInTheDocument();
    expect(screen.getByText(/Hybrid · Kothrud · Pune/)).toBeInTheDocument();
    expect(screen.getByText(/Certificate by Sunrise Bakery/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View challenge' })).toHaveAttribute('href', '/challenges/ch1');
  });

  test('unpaid challenge is labelled volunteer/learning, unverified org is not called verified', () => {
    wrap(<ChallengeCard challenge={{
      ...baseChallenge, eligibility: 'all', certificateOffered: false,
      compensation: { type: 'unpaid' },
      organisation: { _id: 'org2', organisation: { name: 'New NGO', verificationStatus: 'pending' } },
    }} />);
    expect(screen.getByText(/Unpaid · volunteer\/learning/)).toBeInTheDocument();
    expect(screen.queryByText(/Verified organisation/)).not.toBeInTheDocument();
    expect(screen.getByText(/Verification pending/)).toBeInTheDocument();
    expect(screen.getByText('Open to all students')).toBeInTheDocument();
  });

  test('credit-based compensation shows skill credits', () => {
    render(<CompensationBadge compensation={{ type: 'credit-based', credits: 10 }} />);
    expect(screen.getByText(/10 skill credits/)).toBeInTheDocument();
  });
});

describe('ApplicationStatusBadge', () => {
  test('renders readable application statuses', () => {
    render(<>
      <ApplicationStatusBadge status="pending" />
      <ApplicationStatusBadge status="shortlisted" />
      <ApplicationStatusBadge status="accepted" />
      <ApplicationStatusBadge status="rejected" />
    </>);
    expect(screen.getByText('Pending review')).toBeInTheDocument();
    expect(screen.getByText('Shortlisted')).toBeInTheDocument();
    expect(screen.getByText('Accepted')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
  });
});

describe('VerificationBanner (organisation dashboard / admin outcome)', () => {
  test('pending banner explains publishing is locked', () => {
    render(<VerificationBanner organisation={{ verificationStatus: 'pending' }} />);
    expect(screen.getByText(/Verification pending/)).toBeInTheDocument();
    expect(screen.getByText(/publishing unlocks once you are verified/)).toBeInTheDocument();
  });

  test('rejected banner surfaces admin review notes', () => {
    render(<VerificationBanner organisation={{
      verificationStatus: 'rejected', reviewNotes: 'Proof link did not show registration.',
    }} />);
    expect(screen.getByText(/Verification was rejected/)).toBeInTheDocument();
    expect(screen.getByText(/Proof link did not show registration/)).toBeInTheDocument();
  });

  test('verified banner confirms publishing is open', () => {
    render(<VerificationBanner organisation={{ verificationStatus: 'verified' }} />);
    expect(screen.getByText(/Your organisation is verified/)).toBeInTheDocument();
  });
});

describe('Register account-type chooser', () => {
  test('switching to Organisation shows org fields with Pune default and verification note', async () => {
    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: null, loading: false, register: vi.fn() }}>
          <ToastProvider><Register /></ToastProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Skills I can teach/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Organisation/));
    expect(screen.getByLabelText(/Organisation name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Organisation type/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^City/)).toHaveValue('Pune');
    expect(screen.getByText(/Verification required before publishing/)).toBeInTheDocument();
    expect(screen.queryByText(/Skills I can teach/)).not.toBeInTheDocument();
  });
});

describe('StatsBar organisation metrics', () => {
  afterEach(() => vi.restoreAllMocks());
  test('shows challenges/organisations/verified experience when API provides them, after student outcomes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        stats: {
          students: 12, successfulExchanges: 3, completedSessions: 2, learningHours: 2,
          projectsCompleted: 1, portfolioItems: 4, communities: 2, creditsCirculated: 3,
          organisations: 5, challenges: 7, teamsFormed: 4, verifiedCompletions: 6,
        },
      }),
    })));
    wrap(<StatsBar />);
    expect(await screen.findByText('organisation challenges')).toBeInTheDocument();
    expect(screen.getByText('organisations')).toBeInTheDocument();
    expect(screen.getByText('verified experience')).toBeInTheDocument();
  });
});
