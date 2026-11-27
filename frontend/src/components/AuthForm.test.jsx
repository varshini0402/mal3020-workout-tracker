import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { request } from '../api';
import AuthForm from './AuthForm';

vi.mock('../api', () => ({ request: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function fillAndSubmit(user, password) {
  await user.type(screen.getByLabelText(/email/i), 'v@test.com');
  await user.type(screen.getByLabelText(/password/i), password);
  await user.click(screen.getByRole('button', { name: 'Login' }));
}

describe('AuthForm', () => {
  test('shows the server error when login fails', async () => {
    request.mockRejectedValue(new Error('Invalid email or password'));
    const onLogin = vi.fn();
    const user = userEvent.setup();
    render(<AuthForm onLogin={onLogin} />);
    await fillAndSubmit(user, 'wrong');
    expect(await screen.findByText('Invalid email or password')).toBeTruthy();
    expect(onLogin).not.toHaveBeenCalled();
  });

  test('calls onLogin with the token and user when login succeeds', async () => {
    request.mockResolvedValue({ token: 'jwt123', user: { name: 'Arvaysh', role: 'member' } });
    const onLogin = vi.fn();
    const user = userEvent.setup();
    render(<AuthForm onLogin={onLogin} />);
    await fillAndSubmit(user, 'pass1234');
    await waitFor(() => expect(onLogin).toHaveBeenCalled());
    expect(request).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'v@test.com', password: 'pass1234' }
    });
    expect(onLogin).toHaveBeenCalledWith({
      token: 'jwt123',
      user: { name: 'Arvaysh', role: 'member' }
    });
  });

  test('the register form adds name and role fields', async () => {
    const user = userEvent.setup();
    render(<AuthForm onLogin={vi.fn()} />);
    expect(screen.queryByLabelText(/name/i)).toBeNull();
    await user.click(screen.getByRole('link', { name: 'Register' }));
    expect(screen.getByLabelText(/name/i)).toBeTruthy();
    expect(screen.getByLabelText(/role/i)).toBeTruthy();
  });
});