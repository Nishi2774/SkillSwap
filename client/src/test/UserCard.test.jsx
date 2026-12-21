import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi } from 'vitest';
import UserCard from '../components/UserCard';
import { ToastProvider } from '../context/ToastContext';
import { SocketContext } from '../context/SocketContext';

const student = {
  _id:'u2', name:'Kabir Singh', college:'Frigga Institute', bio:'Guitar teacher',
  experience:'6 years guitar', avatarUrl:'', matchPercentage:92, matchedSkills:['Guitar'],
  averageRating:4.8, ratingCount:12, completedExchangesCount:9, profileCompletion:90,
  isOnline:true, socialLinks:{ github:'https://github.com/kabir', linkedin:'', portfolio:'' },
  skillsOffered:[{ name:'Guitar', category:'Music', level:'Advanced' }],
  skillsWanted:[{ name:'React', category:'Programming', level:'Beginner' }],
};
const currentUser = { _id:'u1', name:'Demo', skillsOffered:[{ name:'React' }], skillsWanted:[{ name:'Guitar' }] };

const renderCard = () => render(
  <MemoryRouter>
    <ToastProvider>
      <SocketContext.Provider value={{ onlineIds:new Set(['u2']), unreadNotifications:0, unreadMessages:0,
        refreshCounts:vi.fn(), setUnreadNotifications:vi.fn(), setUnreadMessages:vi.fn() }}>
        <UserCard student={student} currentUser={currentUser} />
      </SocketContext.Provider>
    </ToastProvider>
  </MemoryRouter>
);

describe('UserCard', () => {
  test('shows match %, rating, verified swaps, skills and social links', () => {
    renderCard();
    expect(screen.getByText('92% match')).toBeInTheDocument();
    expect(screen.getByText(/4\.8 \(12\)/)).toBeInTheDocument();
    expect(screen.getByText(/9 verified swaps/)).toBeInTheDocument();
    expect(screen.getByText('Guitar')).toBeInTheDocument();
    expect(screen.getByText('Online now', { exact:false })).toBeInTheDocument();
    expect(screen.getByRole('link', { name:'GitHub' })).toHaveAttribute('href', 'https://github.com/kabir');
    expect(screen.getByText('KS')).toBeInTheDocument(); // initials avatar fallback
  });

  test('propose-a-swap form opens prefilled with complementary skills', async () => {
    renderCard();
    await userEvent.click(screen.getByRole('button', { name:'Propose a swap' }));
    expect(screen.getByLabelText(/I offer/)).toHaveValue('React');
    expect(screen.getByLabelText(/I want to learn/)).toHaveValue('Guitar');
    expect(screen.getByRole('button', { name:'Send request' })).toBeInTheDocument();
  });
});
