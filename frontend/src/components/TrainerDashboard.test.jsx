import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { request } from '../api';
import TrainerDashboard from './TrainerDashboard';

// A fake socket that lets the test fire the events the server would send
const { handlers, fakeSocket } = vi.hoisted(() => {
  const handlers = {};
  const fakeSocket = {
    on: (event, callback) => { handlers[event] = callback; },
    disconnect: () => {}
  };
  return { handlers, fakeSocket };
});

vi.mock('socket.io-client', () => ({ io: () => fakeSocket }));
vi.mock('../api', () => ({ request: vi.fn() }));
vi.mock('./PlanManager', () => ({ default: () => null }));

const member = { _id: '1', name: 'Arvaysh', email: 'arvaysh@test.com' };

function mockApi() {
  request.mockImplementation((path) => {
    if (path === '/users/my-members') return Promise.resolve([member]);
    if (path === '/users/my-members/1/workouts') {
      return Promise.resolve([{
        _id: 'w1', type: 'gym', durationMinutes: 45, date: '2026-11-27',
        exercises: [{ name: 'Squats', sets: 3, reps: 8, weightKg: 65 }]
      }]);
    }
    return Promise.resolve([]);
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TrainerDashboard', () => {
  test('shows Connected once the WebSocket connects', async () => {
    mockApi();
    render(<TrainerDashboard token="t" />);
    expect(screen.getByText('Disconnected')).toBeTruthy();
    act(() => handlers.connect());
    expect(await screen.findByText('Connected')).toBeTruthy();
  });

  test('shows a live line when a workout:logged event arrives', async () => {
    mockApi();
    render(<TrainerDashboard token="t" />);
    expect(screen.getByText(/Waiting for your members/)).toBeTruthy();
    act(() => handlers['workout:logged']({
      memberName: 'Arvaysh',
      workout: { type: 'swim', durationMinutes: 30 }
    }));
    expect(await screen.findByText('Arvaysh logged a swim workout (30 min)')).toBeTruthy();
  });

  test('lists the trainer\'s assigned members', async () => {
    mockApi();
    render(<TrainerDashboard token="t" />);
    expect(await screen.findByText('Arvaysh')).toBeTruthy();
    expect(screen.getByText('arvaysh@test.com')).toBeTruthy();
  });

  test('shows a member\'s workouts read-only, with no edit or delete', async () => {
    mockApi();
    const user = userEvent.setup();
    render(<TrainerDashboard token="t" />);
    await user.click(await screen.findByRole('button', { name: 'View workouts' }));
    expect(await screen.findByText(/Squats/)).toBeTruthy();
    expect(screen.queryByText('Edit')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });
});