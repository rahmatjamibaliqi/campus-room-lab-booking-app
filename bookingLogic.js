(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BookingLogic = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Pure-JS SHA-256 implementation so simulated credential hashing works
   * identically in Node.js, HTTP servers, and file:// browser contexts.
   */
  function sha256Hex(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }

    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i, j;
    var result = '';

    var words = [];
    var asciiBitLength = ascii[lengthProperty] * 8;

    var hash = [];
    var k = [];
    var primeCounter = 0;

    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += '\x80';
    while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;

    for (j = 0; j < words[lengthProperty]; ) {
      var w = words.slice(j, (j += 16));
      var oldHash = hash;
      hash = hash.slice(0, 8);

      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15],
          w2 = w[i - 2];

        var a = hash[0],
          e = hash[4];
        var temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        var temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }

      for (i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  function getTodayDateString(now) {
    var d = now instanceof Date ? now : new Date();
    var year = d.getFullYear();
    var month = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function formatDateDMY(isoDate) {
    if (typeof isoDate !== 'string') return '';
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!match) return isoDate;
    return match[3] + '/' + match[2] + '/' + match[1];
  }

  function parseTimeToMinutes(timeStr) {
    if (typeof timeStr !== 'string') return null;
    var match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!match) return null;
    return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
  }

  function intervalsOverlap(startA, endA, startB, endB) {
    return startA < endB && endA > startB;
  }

  var ROOMS = [
    {
      id: 'lab-1',
      name: 'Lab 1',
      category: 'Computer Lab',
      building: 'Building A · Floor 2',
      capacity: 36,
      equipment: '36 Workstations, Projector, Gigabit LAN'
    },
    {
      id: 'lab-2',
      name: 'Lab 2',
      category: 'Software Engineering Lab',
      building: 'Building A · Floor 2',
      capacity: 30,
      equipment: '30 Dual-Monitor PCs, Smart Display'
    },
    {
      id: 'lab-3',
      name: 'Lab 3',
      category: 'Multimedia & AI Lab',
      building: 'Building B · Floor 1',
      capacity: 24,
      equipment: '24 GPU Workstations, Audio Interface'
    },
    {
      id: 'room-201',
      name: 'Room 201',
      category: 'Seminar Room',
      building: 'Main Hall · Floor 2',
      capacity: 45,
      equipment: 'Conference Mic, Projector, Whiteboard'
    },
    {
      id: 'room-304',
      name: 'Room 304',
      category: 'Lecture Room',
      building: 'Building C · Floor 3',
      capacity: 60,
      equipment: 'Podium Audio, Dual Projectors'
    }
  ];

  // Passwords are stored strictly as SHA-256 hashes (dummy demo credentials):
  // Student: nadia.putri@campus.edu / student123
  // Lecturer: dr.ahmad@campus.edu / lecturer123
  // Admin: admin.facilities@campus.edu / admin123
  var DEMO_USERS = [
    {
      id: 'usr-student-1',
      name: 'Nadia Putri',
      academicId: '2201450012',
      email: 'nadia.putri@campus.edu',
      role: 'Student',
      passwordHash: sha256Hex('student123')
    },
    {
      id: 'usr-lecturer-1',
      name: 'Dr. Ahmad Wijaya',
      academicId: '0014088502',
      email: 'dr.ahmad@campus.edu',
      role: 'Lecturer',
      passwordHash: sha256Hex('lecturer123')
    },
    {
      id: 'usr-admin-1',
      name: 'Budi Santoso',
      academicId: 'ADM-001',
      email: 'admin.facilities@campus.edu',
      role: 'Admin',
      passwordHash: sha256Hex('admin123')
    }
  ];

  function createSeedBookings(referenceDate) {
    var today = referenceDate || getTodayDateString();
    return [
      {
        id: 'bk-1001',
        roomId: 'lab-1',
        date: today,
        startTime: '09:00',
        endTime: '11:00',
        purpose: 'Operating Systems Practicum',
        status: 'Approved',
        userId: 'usr-lecturer-1',
        borrowerName: 'Dr. Ahmad Wijaya',
        borrowerId: '0014088502',
        borrowerEmail: 'dr.ahmad@campus.edu',
        createdAt: today + 'T07:30:00',
        reviewedAt: today + 'T07:45:00',
        adminNote: 'Approved for regular practicum schedule.'
      },
      {
        id: 'bk-1002',
        roomId: 'lab-2',
        date: today,
        startTime: '13:00',
        endTime: '15:00',
        purpose: 'Web Engineering Study Group',
        status: 'Approved',
        userId: 'usr-student-1',
        borrowerName: 'Nadia Putri',
        borrowerId: '2201450012',
        borrowerEmail: 'nadia.putri@campus.edu',
        createdAt: today + 'T08:00:00',
        reviewedAt: today + 'T08:15:00',
        adminNote: ''
      },
      {
        id: 'bk-1003',
        roomId: 'room-201',
        date: today,
        startTime: '14:00',
        endTime: '16:00',
        purpose: 'Robotics Club Semester Briefing',
        status: 'Pending',
        userId: 'usr-student-1',
        borrowerName: 'Nadia Putri',
        borrowerId: '2201450012',
        borrowerEmail: 'nadia.putri@campus.edu',
        createdAt: today + 'T08:20:00',
        reviewedAt: null,
        adminNote: ''
      },
      {
        id: 'bk-1004',
        roomId: 'lab-3',
        date: today,
        startTime: '08:00',
        endTime: '10:00',
        purpose: 'AI Capstone Dataset Review',
        status: 'Rejected',
        userId: 'usr-student-2',
        borrowerName: 'Raka Pratama',
        borrowerId: '2101450088',
        borrowerEmail: 'raka.pratama@campus.edu',
        createdAt: today + 'T07:00:00',
        reviewedAt: today + 'T07:25:00',
        adminNote: 'Workstation maintenance window.'
      }
    ];
  }

  function authenticateUser(email, password, users) {
    var list = Array.isArray(users) ? users : DEMO_USERS;
    var normalizedEmail = String(email || '').trim().toLowerCase();
    var pwdHash = sha256Hex(String(password || ''));
    for (var i = 0; i < list.length; i++) {
      if (list[i].email.toLowerCase() === normalizedEmail && list[i].passwordHash === pwdHash) {
        return {
          ok: true,
          user: {
            id: list[i].id,
            name: list[i].name,
            academicId: list[i].academicId,
            email: list[i].email,
            role: list[i].role
          }
        };
      }
    }
    return {
      ok: false,
      message: 'Invalid campus email or password.'
    };
  }

  function toPublicScheduleItem(booking) {
    return {
      id: booking.id,
      roomId: booking.roomId,
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      purpose: booking.purpose,
      status: booking.status === 'Approved' ? 'Booked' : booking.status
    };
  }

  function findApprovedConflict(roomId, date, startTime, endTime, bookings, excludeBookingId) {
    var reqStart = parseTimeToMinutes(startTime);
    var reqEnd = parseTimeToMinutes(endTime);
    if (reqStart === null || reqEnd === null || reqEnd <= reqStart) {
      return null;
    }

    for (var i = 0; i < bookings.length; i++) {
      var bk = bookings[i];
      if (excludeBookingId && bk.id === excludeBookingId) continue;
      if (bk.status !== 'Approved') continue;
      if (bk.roomId !== roomId || bk.date !== date) continue;

      var bkStart = parseTimeToMinutes(bk.startTime);
      var bkEnd = parseTimeToMinutes(bk.endTime);
      if (bkStart === null || bkEnd === null) continue;

      if (intervalsOverlap(reqStart, reqEnd, bkStart, bkEnd)) {
        return bk;
      }
    }
    return null;
  }

  function getRoomAvailability(roomId, date, startTime, endTime, bookings) {
    var reqStart = parseTimeToMinutes(startTime);
    var reqEnd = parseTimeToMinutes(endTime);
    if (reqStart === null || reqEnd === null || reqEnd <= reqStart) {
      return {
        status: 'InvalidTime',
        conflicts: []
      };
    }

    var conflicts = [];
    for (var i = 0; i < bookings.length; i++) {
      var bk = bookings[i];
      if (bk.status !== 'Approved') continue;
      if (bk.roomId !== roomId || bk.date !== date) continue;

      var bkStart = parseTimeToMinutes(bk.startTime);
      var bkEnd = parseTimeToMinutes(bk.endTime);
      if (bkStart === null || bkEnd === null) continue;

      if (intervalsOverlap(reqStart, reqEnd, bkStart, bkEnd)) {
        conflicts.push(toPublicScheduleItem(bk));
      }
    }

    conflicts.sort(function (a, b) {
      return parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
    });

    return {
      status: conflicts.length > 0 ? 'Booked' : 'Available',
      conflicts: conflicts
    };
  }

  function getPublicScheduleForRoom(roomId, date, bookings) {
    var items = [];
    for (var i = 0; i < bookings.length; i++) {
      var bk = bookings[i];
      if (bk.status === 'Approved' && bk.roomId === roomId && bk.date === date) {
        items.push(toPublicScheduleItem(bk));
      }
    }
    items.sort(function (a, b) {
      return parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
    });
    return items;
  }

  function getRoomName(roomId) {
    for (var i = 0; i < ROOMS.length; i++) {
      if (ROOMS[i].id === roomId) return ROOMS[i].name;
    }
    return roomId;
  }

  function isValidCampusEmail(email) {
    var trimmed = String(email || '').trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  }

  function createBookingRequest(input, existingBookings) {
    var bookings = Array.isArray(existingBookings) ? existingBookings : [];
    var borrowerName = String((input && input.borrowerName) || '').trim();
    var borrowerId = String((input && input.borrowerId) || '').trim();
    var borrowerEmail = String((input && input.borrowerEmail) || '').trim();
    var roomId = String((input && input.roomId) || '').trim();
    var date = String((input && input.date) || '').trim();
    var startTime = String((input && input.startTime) || '').trim();
    var endTime = String((input && input.endTime) || '').trim();
    var purpose = String((input && input.purpose) || '').trim();
    var userId = (input && input.userId) || null;

    if (!borrowerName || !borrowerId || !borrowerEmail) {
      return {
        ok: false,
        errorCode: 'MISSING_IDENTITY',
        message: 'Name, Student/Lecturer ID, and Campus Email are required.'
      };
    }

    if (!isValidCampusEmail(borrowerEmail)) {
      return {
        ok: false,
        errorCode: 'INVALID_EMAIL',
        message: 'Please enter a valid campus email address.'
      };
    }

    if (!roomId || !date || !startTime || !endTime || !purpose) {
      return {
        ok: false,
        errorCode: 'MISSING_FIELDS',
        message: 'Room, date, start time, end time, and purpose are required.'
      };
    }

    var startMins = parseTimeToMinutes(startTime);
    var endMins = parseTimeToMinutes(endTime);
    if (startMins === null || endMins === null) {
      return {
        ok: false,
        errorCode: 'INVALID_TIME',
        message: 'Please enter valid start and end times (HH:MM).'
      };
    }

    if (endMins <= startMins) {
      return {
        ok: false,
        errorCode: 'INVALID_RANGE',
        message: 'End time must be after start time.'
      };
    }

    var conflict = findApprovedConflict(roomId, date, startTime, endTime, bookings);
    if (conflict) {
      return {
        ok: false,
        errorCode: 'SCHEDULE_CONFLICT',
        message:
          'Schedule conflict: ' +
          getRoomName(roomId) +
          ' is already booked from ' +
          conflict.startTime +
          ' to ' +
          conflict.endTime +
          ' on ' +
          formatDateDMY(date) +
          '.',
        conflict: toPublicScheduleItem(conflict)
      };
    }

    var newBooking = {
      id: 'bk-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      roomId: roomId,
      date: date,
      startTime: startTime,
      endTime: endTime,
      purpose: purpose,
      status: 'Pending',
      userId: userId,
      borrowerName: borrowerName,
      borrowerId: borrowerId,
      borrowerEmail: borrowerEmail,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
      adminNote: ''
    };

    return {
      ok: true,
      booking: newBooking
    };
  }

  function reviewBookingRequest(bookingId, decision, existingBookings, adminNote) {
    if (decision !== 'Approved' && decision !== 'Rejected') {
      return {
        ok: false,
        errorCode: 'INVALID_DECISION',
        message: 'Decision must be Approved or Rejected.'
      };
    }

    var bookings = Array.isArray(existingBookings) ? existingBookings : [];
    var target = null;
    for (var i = 0; i < bookings.length; i++) {
      if (bookings[i].id === bookingId) {
        target = bookings[i];
        break;
      }
    }

    if (!target) {
      return {
        ok: false,
        errorCode: 'NOT_FOUND',
        message: 'Booking request not found.'
      };
    }

    if (target.status !== 'Pending') {
      return {
        ok: false,
        errorCode: 'ALREADY_REVIEWED',
        message: 'This booking request has already been reviewed.'
      };
    }

    if (decision === 'Approved') {
      var conflict = findApprovedConflict(
        target.roomId,
        target.date,
        target.startTime,
        target.endTime,
        bookings,
        target.id
      );
      if (conflict) {
        return {
          ok: false,
          errorCode: 'SCHEDULE_CONFLICT',
          message:
            'Schedule conflict: ' +
            getRoomName(target.roomId) +
            ' already has an approved booking from ' +
            conflict.startTime +
            ' to ' +
            conflict.endTime +
            '.',
          conflict: toPublicScheduleItem(conflict)
        };
      }
    }

    var updatedBookings = bookings.map(function (bk) {
      if (bk.id !== bookingId) return bk;
      return Object.assign({}, bk, {
        status: decision,
        reviewedAt: new Date().toISOString(),
        adminNote: String(adminNote || '').trim()
      });
    });

    return {
      ok: true,
      bookings: updatedBookings
    };
  }

  function getVisibleBookingsForUser(bookings, currentUser) {
    if (!currentUser) return [];
    var list = Array.isArray(bookings) ? bookings : [];
    if (currentUser.role === 'Admin') {
      return list.map(function (bk) {
        return Object.assign({}, bk);
      });
    }

    // Student or Lecturer: only their own bookings (never other users' IDs/emails)
    return list
      .filter(function (bk) {
        return (
          (bk.userId && bk.userId === currentUser.id) ||
          bk.borrowerId === currentUser.academicId ||
          bk.borrowerEmail.toLowerCase() === currentUser.email.toLowerCase()
        );
      })
      .map(function (bk) {
        return Object.assign({}, bk);
      });
  }

  return {
    ROOMS: ROOMS,
    DEMO_USERS: DEMO_USERS,
    sha256Hex: sha256Hex,
    getTodayDateString: getTodayDateString,
    formatDateDMY: formatDateDMY,
    parseTimeToMinutes: parseTimeToMinutes,
    intervalsOverlap: intervalsOverlap,
    createSeedBookings: createSeedBookings,
    authenticateUser: authenticateUser,
    toPublicScheduleItem: toPublicScheduleItem,
    findApprovedConflict: findApprovedConflict,
    getRoomAvailability: getRoomAvailability,
    getPublicScheduleForRoom: getPublicScheduleForRoom,
    getRoomName: getRoomName,
    createBookingRequest: createBookingRequest,
    reviewBookingRequest: reviewBookingRequest,
    getVisibleBookingsForUser: getVisibleBookingsForUser
  };
}));
