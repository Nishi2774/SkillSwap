import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi } from 'vitest';
import Login from '../pages/Login';
import { AuthContext } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

const renderLogin = (login) => render(
  <MemoryRouter>
    <AuthContext.Provider value={{ user:null, loading:false, login, register:vi.fn(), logout:vi.fn() }}>
      <ToastProvider><Login /></ToastProvider>
    </AuthContext.Provider>
  </MemoryRouter>
);

describe('Login page', () => {
  test('validates email format before calling the API', async () => {
    const login = vi.fn();
    renderLogin(login);
    await userEvent.type(screen.getByLabelText(/Email/), 'not-an-email');
    await userEvent.type(screen.getByLabelText(/Password/), 'secret123');
    await userEvent.click(screen.getByRole('button', { name:'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/);
    expect(login).not.toHaveBeenCalled();
  });

  test('submits credentials and shows server errors', async () => {
    const login = vi.fn().mockRejectedValue(new Error('Invalid email or password'));
    renderLogin(login);
    await userEvent.type(screen.getByLabelText(/Email/), 'demo@skillswap.dev');
    await userEvent.type(screen.getByLabelText(/Password/), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name:'Log in' }));
    expect(login).toHaveBeenCalledWith({ email:'demo@skillswap.dev', password:'wrong-pass' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Invalid email or password/);
  });

  test('offers forgot-password and register links', () => {
    renderLogin(vi.fn());
    expect(screen.getByRole('link', { name:/Forgot password/ })).toHaveAttribute('href', '/forgot-password');
    expect(screen.getByRole('link', { name:/Create an account/ })).toHaveAttribute('href', '/register');
  });
});
