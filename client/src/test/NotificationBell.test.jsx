import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi } from 'vitest';
import NotificationBell from '../components/NotificationBell';
import { SocketContext } from '../context/SocketContext';
import { notificationsApi } from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, notificationsApi:{ list:vi.fn(), markRead:vi.fn(), markAllRead:vi.fn() } };
});

describe('NotificationBell', () => {
  test('shows unread badge and dropdown items', async () => {
    notificationsApi.list.mockResolvedValue({ notifications:[
      { _id:'n1', title:'Kabir wants to swap skills with you', isRead:false, link:'/dashboard', createdAt:new Date().toISOString() },
    ], unreadCount:3 });
    render(
      <MemoryRouter>
        <SocketContext.Provider value={{ onlineIds:new Set(), unreadNotifications:3, unreadMessages:0,
          refreshCounts:vi.fn(), setUnreadNotifications:vi.fn(), setUnreadMessages:vi.fn() }}>
          <NotificationBell />
        </SocketContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText('3')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name:/Notifications, 3 unread/ }));
    expect(await screen.findByText('Kabir wants to swap skills with you')).toBeInTheDocument();
    expect(screen.getByRole('link', { name:/View all notifications/ })).toBeInTheDocument();
  });
});

describe('NotificationBell audit fixes', () => {
  test('shows an error (not fake-empty) when loading fails, with aria-expanded', async () => {
    notificationsApi.list.mockRejectedValue(new Error('Cannot reach the server'));
    render(
      <MemoryRouter>
        <SocketContext.Provider value={{ onlineIds:new Set(), unreadNotifications:0, unreadMessages:0,
          refreshCounts:vi.fn(), setUnreadNotifications:vi.fn(), setUnreadMessages:vi.fn() }}>
          <NotificationBell />
        </SocketContext.Provider>
      </MemoryRouter>
    );
    const bell = screen.getByRole('button', { name:/Notifications/ });
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('Cannot reach the server')).toBeInTheDocument();
    expect(screen.queryByText('No notifications yet.')).not.toBeInTheDocument();
  });
});
