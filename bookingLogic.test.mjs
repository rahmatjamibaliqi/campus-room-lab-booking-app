import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Logic = require('./bookingLogic.js');

test('Sample data: Lab 1 is booked from 09:00 to 11:00 today', () => {
  const today = Logic.getTodayDateString();
  const bookings = Logic.createSeedBookings(today);
  const availability = Logic.getRoomAvailability('lab-1', today, '09:00', '11:00', bookings);

  assert.equal(availability.status, 'Booked');
  assert.equal(availability.conflicts.length, 1);
  assert.equal(availability.conflicts[0].purpose, 'Operating Systems Practicum');
});

test('Required test case: Lab 1 booked 09:00-11:00 rejects 10:00-12:00 same day with Schedule conflict', () => {
  const today = Logic.getTodayDateString();
  const bookings = Logic.createSeedBookings(today);

  const res = Logic.createBookingRequest(
    {
      userId: 'usr-student-1',
      borrowerName: 'Nadia Putri',
      borrowerId: '2201450012',
      borrowerEmail: 'nadia.putri@campus.edu',
      roomId: 'lab-1',
      date: today,
      startTime: '10:00',
      endTime: '12:00',
      purpose: 'Network Security Lab'
    },
    bookings
  );

  assert.equal(res.ok, false);
  assert.equal(res.errorCode, 'SCHEDULE_CONFLICT');
  assert.match(res.message, /Schedule conflict/);
});

test('Adjacent non-overlapping slot (11:00-12:00) on Lab 1 is allowed as Pending', () => {
  const today = Logic.getTodayDateString();
  const bookings = Logic.createSeedBookings(today);

  const res = Logic.createBookingRequest(
    {
      userId: 'usr-student-1',
      borrowerName: 'Nadia Putri',
      borrowerId: '2201450012',
      borrowerEmail: 'nadia.putri@campus.edu',
      roomId: 'lab-1',
      date: today,
      startTime: '11:00',
      endTime: '12:00',
      purpose: 'Algorithms Study Session'
    },
    bookings
  );

  assert.equal(res.ok, true);
  assert.equal(res.booking.status, 'Pending');
});

test('Privacy: public schedule omits borrower name, ID, and email', () => {
  const today = Logic.getTodayDateString();
  const bookings = Logic.createSeedBookings(today);
  const publicItems = Logic.getPublicScheduleForRoom('lab-1', today, bookings);

  assert.equal(publicItems.length, 1);
  const item = publicItems[0];
  assert.equal(item.status, 'Booked');
  assert.equal(item.purpose, 'Operating Systems Practicum');
  assert.equal('borrowerName' in item, false);
  assert.equal('borrowerId' in item, false);
  assert.equal('borrowerEmail' in item, false);
});

test('Privacy: Student sees only own bookings; Admin sees all bookings with IDs and emails', () => {
  const today = Logic.getTodayDateString();
  const bookings = Logic.createSeedBookings(today);

  const studentAuth = Logic.authenticateUser('nadia.putri@campus.edu', 'student123');
  assert.equal(studentAuth.ok, true);

  const adminAuth = Logic.authenticateUser('admin.facilities@campus.edu', 'admin123');
  assert.equal(adminAuth.ok, true);

  const studentVisible = Logic.getVisibleBookingsForUser(bookings, studentAuth.user);
  assert.ok(studentVisible.every((b) => b.borrowerEmail === 'nadia.putri@campus.edu'));

  const adminVisible = Logic.getVisibleBookingsForUser(bookings, adminAuth.user);
  assert.equal(adminVisible.length, bookings.length);
  assert.ok(adminVisible.some((b) => b.borrowerId === '0014088502'));
});

test('Passwords are stored as SHA-256 hashes and verified accurately', () => {
  for (const user of Logic.DEMO_USERS) {
    assert.match(user.passwordHash, /^[a-f0-9]{64}$/);
    assert.equal('password' in user, false);
  }
  assert.equal(Logic.authenticateUser('nadia.putri@campus.edu', 'wrongpass').ok, false);
});

test('Admin single-level approval blocks overlapping pending requests', () => {
  const today = Logic.getTodayDateString();
  const base = Logic.createSeedBookings(today);

  // Add two overlapping pending requests for Room 304 (10:00-12:00 and 11:00-13:00)
  const r1 = Logic.createBookingRequest(
    {
      borrowerName: 'Nadia Putri',
      borrowerId: '2201450012',
      borrowerEmail: 'nadia.putri@campus.edu',
      roomId: 'room-304',
      date: today,
      startTime: '10:00',
      endTime: '12:00',
      purpose: 'Seminar A'
    },
    base
  );
  const r2 = Logic.createBookingRequest(
    {
      borrowerName: 'Dr. Ahmad Wijaya',
      borrowerId: '0014088502',
      borrowerEmail: 'dr.ahmad@campus.edu',
      roomId: 'room-304',
      date: today,
      startTime: '11:00',
      endTime: '13:00',
      purpose: 'Seminar B'
    },
    base
  );
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);

  const withBoth = [...base, r1.booking, r2.booking];
  const approve1 = Logic.reviewBookingRequest(r1.booking.id, 'Approved', withBoth);
  assert.equal(approve1.ok, true);

  const approve2 = Logic.reviewBookingRequest(r2.booking.id, 'Approved', approve1.bookings);
  assert.equal(approve2.ok, false);
  assert.equal(approve2.errorCode, 'SCHEDULE_CONFLICT');
});

test('formatDateDMY formats ISO YYYY-MM-DD as DD/MM/YYYY', () => {
  assert.equal(Logic.formatDateDMY('2026-12-13'), '13/12/2026');
  assert.equal(Logic.formatDateDMY('2026-01-05'), '05/01/2026');
});
