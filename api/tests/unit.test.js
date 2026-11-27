const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { requireAuth } = require('../middleware/auth');
const Workout = require('../models/Workout');
const User = require('../models/User');
const Plan = require('../models/Plan');

const SECRET = 'dev-secret-change-me';
const newId = () => new mongoose.Types.ObjectId();

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('requireAuth edge cases', () => {
  test('rejects a header without the Bearer prefix', () => {
    const token = jwt.sign({ id: 'a1', role: 'member' }, SECRET);
    const req = { headers: { authorization: token } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects a malformed token', () => {
    const req = { headers: { authorization: 'Bearer not-a-real-token' } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects an expired token', () => {
    const token = jwt.sign({ id: 'a1', role: 'member' }, SECRET, { expiresIn: -10 });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('attaches the admin role from a valid token', () => {
    const token = jwt.sign({ id: 'a1', role: 'admin' }, SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user.role).toBe('admin');
  });
});

describe('Workout validation', () => {
  const userId = newId();

  test('accepts a valid gym workout', () => {
    const w = new Workout({ userId, type: 'gym', durationMinutes: 45,
      exercises: [{ name: 'Squats', sets: 3, reps: 8, weightKg: 60 }] });
    expect(w.validateSync()).toBeUndefined();
  });

  test('accepts a valid swim workout', () => {
    const w = new Workout({ userId, type: 'swim', durationMinutes: 30,
      swim: { laps: 20, distanceMeters: 500, stroke: 'freestyle' } });
    expect(w.validateSync()).toBeUndefined();
  });

  test('rejects a negative duration', () => {
    const w = new Workout({ userId, type: 'gym', durationMinutes: -5 });
    expect(w.validateSync().errors.durationMinutes).toBeDefined();
  });

  test('rejects a zero duration', () => {
    const w = new Workout({ userId, type: 'gym', durationMinutes: 0 });
    expect(w.validateSync().errors.durationMinutes).toBeDefined();
  });

  test('rejects an unknown workout type', () => {
    const w = new Workout({ userId, type: 'yoga', durationMinutes: 30 });
    expect(w.validateSync().errors.type).toBeDefined();
  });

  test('requires a user id', () => {
    const w = new Workout({ type: 'gym', durationMinutes: 30 });
    expect(w.validateSync().errors.userId).toBeDefined();
  });
});

describe('User validation', () => {
  const base = { name: 'Test', email: 'test@example.com', passwordHash: 'x' };

  test('defaults the role to member', () => {
    expect(new User(base).role).toBe('member');
  });

  test('rejects an unknown role', () => {
    const u = new User({ ...base, role: 'superuser' });
    expect(u.validateSync().errors.role).toBeDefined();
  });

  test('lowercases the email', () => {
    const u = new User({ ...base, email: 'Test@Example.COM' });
    expect(u.email).toBe('test@example.com');
  });

  test('requires an email', () => {
    const u = new User({ name: 'Test', passwordHash: 'x' });
    expect(u.validateSync().errors.email).toBeDefined();
  });
});

describe('Plan validation', () => {
  test('accepts a valid plan', () => {
    const p = new Plan({ trainerId: newId(), memberId: newId(), title: 'Strength',
      items: [{ exercise: 'Squats', sets: 4, reps: 8, dayOfWeek: 'Monday' }] });
    expect(p.validateSync()).toBeUndefined();
  });

  test('requires a title', () => {
    const p = new Plan({ trainerId: newId(), memberId: newId() });
    expect(p.validateSync().errors.title).toBeDefined();
  });
});

describe('Password hashing', () => {
  test('stores a hash, and only the right password matches', async () => {
    const hash = await bcrypt.hash('pass1234', 10);
    expect(hash).not.toBe('pass1234');
    expect(await bcrypt.compare('pass1234', hash)).toBe(true);
    expect(await bcrypt.compare('wrong', hash)).toBe(false);
  });
});