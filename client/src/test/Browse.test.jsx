import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import Browse from '../pages/Browse';
import { AuthContext } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { SocketContext } from '../context/SocketContext';
import { usersApi } from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, usersApi:{ browse:vi.fn(), recommendations:vi.fn() } };
});

const student = (id, name, match) => ({
  _id:id, name, college:'Test College', bio:'', experience:'', avatarUrl:'',
  matchPercentage:match, matchedSkills:[], averageRating:0, ratingCount:0,
  completedExchangesCount:0, profileCompletion:50, isOnline:false, socialLinks:{},
  skillsOffered:[{ name:'Guitar', category:'Music', level:'Advanced' }], skillsWanted:[],
});
const me = { _id:'me', name:'Demo', skillsOffered:[{ name:'React' }], skillsWanted:[{ name:'Guitar' }] };

const renderBrowse = () => render(
  <MemoryRouter>
    <AuthContext.Provider value={{ user:me, loading:false }}>
      <ToastProvider>
        <SocketContext.Provider value={{ onlineIds:new Set(), unreadNotifications:0, unreadMessages:0,
          refreshCounts:vi.fn(), setUnreadNotifications:vi.fn(), setUnreadMessages:vi.fn() }}>
          <Browse />
        </SocketContext.Provider>
      </ToastProvider>
    </AuthContext.Provider>
  </MemoryRouter>
);

describe('Browse page', () => {
  beforeEach(() => {
    usersApi.recommendations.mockResolvedValue({ users:[] });
    usersApi.browse.mockResolvedValue({
      users:[student('u2','Kabir Singh',92)], total:12, pages:2, page:1, count:1,
    });
  });

  test('renders students, total count and pagination controls', async () => {
    renderBrowse();
    expect(await screen.findByText('Kabir Singh')).toBeInTheDocument();
    expect(screen.getByText(/12 students found/)).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name:/Next/ }));
    await waitFor(() => expect(usersApi.browse).toHaveBeenCalledWith(
      expect.objectContaining({ page:2 })));
  });

  test('search and category filters are sent to the API', async () => {
    renderBrowse();
    await screen.findByText('Kabir Singh');
    await userEvent.type(screen.getByPlaceholderText(/Name, college or skill/), 'guitar');
    await waitFor(() => expect(usersApi.browse).toHaveBeenCalledWith(
      expect.objectContaining({ search:'guitar' })));
    await userEvent.click(screen.getByRole('button', { name:'Music' }));
    await waitFor(() => expect(usersApi.browse).toHaveBeenCalledWith(
      expect.objectContaining({ category:'Music' })));
  });
});
