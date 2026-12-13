(function () {
  'use strict';

  var Logic = window.BookingLogic;
  var STORAGE_KEY_BOOKINGS = 'campus_booking_mvp_bookings_v1';
  var STORAGE_KEY_USER = 'campus_booking_mvp_user_v1';

  var state = {
    activeTab: 'schedule',
    currentUser: null,
    bookings: [],
    filterDate: Logic.getTodayDateString(),
    filterStart: '10:00',
    filterEnd: '12:00',
    historyStatusFilter: 'All'
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function loadState() {
    try {
      var savedBookings = localStorage.getItem(STORAGE_KEY_BOOKINGS);
      state.bookings = savedBookings ? JSON.parse(savedBookings) : Logic.createSeedBookings();
    } catch (e) {
      state.bookings = Logic.createSeedBookings();
    }

    try {
      var savedUser = localStorage.getItem(STORAGE_KEY_USER);
      state.currentUser = savedUser ? JSON.parse(savedUser) : null;
    } catch (e) {
      state.currentUser = null;
    }
  }

  function saveBookings() {
    try {
      localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(state.bookings));
    } catch (e) {
      // Ignore storage errors in restricted contexts
    }
  }

  function saveUser() {
    try {
      if (state.currentUser) {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(state.currentUser));
      } else {
        localStorage.removeItem(STORAGE_KEY_USER);
      }
    } catch (e) {
      // Ignore storage errors
    }
  }

  var toastTimer = null;
  function showToast(message) {
    var toast = document.getElementById('global-toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.add('hidden');
    }, 3500);
  }

  function statusBadgeClass(status) {
    if (status === 'Available') return 'status-badge status-available';
    if (status === 'Booked') return 'status-badge status-booked';
    if (status === 'Approved') return 'status-badge status-approved';
    if (status === 'Rejected') return 'status-badge status-rejected';
    return 'status-badge status-pending';
  }

  function renderAuthHeader() {
    var pill = document.getElementById('user-pill');
    var roleBadge = document.getElementById('user-role-badge');
    var nameLabel = document.getElementById('user-name-label');
    var authBtn = document.getElementById('btn-auth-toggle');
    var adminTab = document.getElementById('nav-tab-admin');
    var pendingBadge = document.getElementById('pending-count-badge');

    if (state.currentUser) {
      pill.classList.remove('hidden');
      roleBadge.textContent = state.currentUser.role;
      nameLabel.textContent = state.currentUser.name;
      authBtn.textContent = 'Sign Out';
    } else {
      pill.classList.add('hidden');
      authBtn.textContent = 'Sign In';
    }

    var isAdmin = state.currentUser && state.currentUser.role === 'Admin';
    if (isAdmin) {
      adminTab.classList.remove('hidden');
      var pendingCount = state.bookings.filter(function (bk) {
        return bk.status === 'Pending';
      }).length;
      if (pendingCount > 0) {
        pendingBadge.textContent = String(pendingCount);
        pendingBadge.classList.remove('hidden');
      } else {
        pendingBadge.classList.add('hidden');
      }
    } else {
      adminTab.classList.add('hidden');
      if (state.activeTab === 'admin') {
        state.activeTab = 'schedule';
      }
    }
  }

  function switchTab(tabName) {
    if (tabName === 'admin' && (!state.currentUser || state.currentUser.role !== 'Admin')) {
      tabName = 'schedule';
    }
    state.activeTab = tabName;

    var tabs = document.querySelectorAll('.nav-tab');
    tabs.forEach(function (btn) {
      var active = btn.getAttribute('data-tab') === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    var sections = ['schedule', 'book', 'history', 'admin'];
    sections.forEach(function (name) {
      var sec = document.getElementById('view-' + name);
      if (sec) sec.classList.toggle('hidden', name !== tabName);
    });

    renderCurrentView();
  }

  function renderScheduleView() {
    var dateInput = document.getElementById('filter-date');
    var startInput = document.getElementById('filter-start');
    var endInput = document.getElementById('filter-end');
    var summary = document.getElementById('filter-slot-summary');
    var errorEl = document.getElementById('filter-error');
    var grid = document.getElementById('rooms-grid');

    dateInput.value = state.filterDate;
    startInput.value = state.filterStart;
    endInput.value = state.filterEnd;
    summary.textContent = Logic.formatDateDMY(state.filterDate) + ' · ' + state.filterStart + ' – ' + state.filterEnd;

    var startMins = Logic.parseTimeToMinutes(state.filterStart);
    var endMins = Logic.parseTimeToMinutes(state.filterEnd);
    var validTime = startMins !== null && endMins !== null && endMins > startMins;

    if (!validTime) {
      errorEl.textContent = 'End time must be after start time to check availability.';
      errorEl.classList.remove('hidden');
    } else {
      errorEl.classList.add('hidden');
    }

    grid.innerHTML = '';
    Logic.ROOMS.forEach(function (room) {
      var availability = validTime
        ? Logic.getRoomAvailability(room.id, state.filterDate, state.filterStart, state.filterEnd, state.bookings)
        : { status: 'InvalidTime', conflicts: [] };
      var publicSlots = Logic.getPublicScheduleForRoom(room.id, state.filterDate, state.bookings);

      var card = el('article', 'card room-card');

      var head = el('div', 'room-card-head');
      var titleWrap = el('div');
      titleWrap.appendChild(el('h3', 'room-title', room.name));
      titleWrap.appendChild(el('p', 'room-meta', room.category + ' · ' + room.building));
      head.appendChild(titleWrap);

      if (validTime) {
        var badge = el('span', statusBadgeClass(availability.status), availability.status);
        head.appendChild(badge);
      }
      card.appendChild(head);

      card.appendChild(el('div', 'room-specs', 'Capacity: ' + room.capacity + ' seats · ' + room.equipment));

      // Public schedule: strictly shows ONLY status (Booked), time, and activity name (no IDs, emails, or names)
      var schedBlock = el('div', 'room-schedule-block');
      schedBlock.appendChild(el('h4', 'room-schedule-heading', 'Approved Schedule (' + Logic.formatDateDMY(state.filterDate) + ')'));

      if (publicSlots.length === 0) {
        schedBlock.appendChild(el('p', 'no-slots', 'No approved bookings for this date.'));
      } else {
        var ul = el('ul', 'schedule-slot-list');
        var conflictIds = availability.conflicts.map(function (c) {
          return c.id;
        });

        publicSlots.forEach(function (slot) {
          var isConflict = conflictIds.indexOf(slot.id) !== -1;
          var li = el('li', 'schedule-slot-item' + (isConflict ? ' is-conflict' : ''));
          li.appendChild(el('span', 'slot-time', slot.startTime + '–' + slot.endTime));
          li.appendChild(el('span', 'slot-purpose', slot.purpose));
          li.appendChild(el('span', statusBadgeClass('Booked'), slot.status));
          ul.appendChild(li);
        });
        schedBlock.appendChild(ul);
      }
      card.appendChild(schedBlock);

      var actionBtn = el('button', 'btn btn-secondary btn-full', 'Book This Room');
      actionBtn.type = 'button';
      actionBtn.addEventListener('click', function () {
        document.getElementById('bk-room').value = room.id;
        document.getElementById('bk-date').value = state.filterDate;
        document.getElementById('bk-start').value = state.filterStart;
        document.getElementById('bk-end').value = state.filterEnd;
        switchTab('book');
      });
      card.appendChild(actionBtn);

      grid.appendChild(card);
    });
  }

  function populateRoomSelect() {
    var select = document.getElementById('bk-room');
    if (select.options.length > 0) return;
    Logic.ROOMS.forEach(function (room) {
      var opt = document.createElement('option');
      opt.value = room.id;
      opt.textContent = room.name + ' — ' + room.category + ' (' + room.capacity + ' seats)';
      select.appendChild(opt);
    });
  }

  function renderSlotPreview() {
    var roomId = document.getElementById('bk-room').value || Logic.ROOMS[0].id;
    var date = document.getElementById('bk-date').value || state.filterDate;
    var container = document.getElementById('slot-preview-list');
    container.innerHTML = '';

    var slots = Logic.getPublicScheduleForRoom(roomId, date, state.bookings);
    if (slots.length === 0) {
      container.appendChild(
        el('p', 'no-slots', 'No approved bookings on ' + Logic.getRoomName(roomId) + ' for ' + Logic.formatDateDMY(date) + '.')
      );
      return;
    }

    slots.forEach(function (slot) {
      var item = el('div', 'schedule-slot-item');
      item.appendChild(el('span', 'slot-time', slot.startTime + '–' + slot.endTime));
      item.appendChild(el('span', 'slot-purpose', slot.purpose));
      item.appendChild(el('span', statusBadgeClass('Booked'), 'Booked'));
      container.appendChild(item);
    });
  }

  function renderBookView() {
    populateRoomSelect();
    var gate = document.getElementById('book-auth-gate');
    var wrapper = document.getElementById('book-form-wrapper');

    if (!state.currentUser) {
      gate.classList.remove('hidden');
      wrapper.classList.add('hidden');
      return;
    }

    gate.classList.add('hidden');
    wrapper.classList.remove('hidden');

    var nameInput = document.getElementById('bk-name');
    var idInput = document.getElementById('bk-id');
    var emailInput = document.getElementById('bk-email');
    var dateInput = document.getElementById('bk-date');
    var startInput = document.getElementById('bk-start');
    var endInput = document.getElementById('bk-end');

    if (!nameInput.value) nameInput.value = state.currentUser.name;
    if (!idInput.value) idInput.value = state.currentUser.academicId;
    if (!emailInput.value) emailInput.value = state.currentUser.email;
    if (!dateInput.value) dateInput.value = state.filterDate;
    if (!startInput.value) startInput.value = state.filterStart;
    if (!endInput.value) endInput.value = state.filterEnd;

    renderSlotPreview();
  }

  function prefillBookingIdentityFromUser() {
    if (!state.currentUser) {
      document.getElementById('bk-name').value = '';
      document.getElementById('bk-id').value = '';
      document.getElementById('bk-email').value = '';
      return;
    }
    document.getElementById('bk-name').value = state.currentUser.name;
    document.getElementById('bk-id').value = state.currentUser.academicId;
    document.getElementById('bk-email').value = state.currentUser.email;
  }

  function renderHistoryView() {
    var gate = document.getElementById('history-auth-gate');
    var container = document.getElementById('history-container');
    var desc = document.getElementById('history-desc');

    if (!state.currentUser) {
      gate.classList.remove('hidden');
      container.classList.add('hidden');
      return;
    }

    gate.classList.add('hidden');
    container.classList.remove('hidden');

    var isAdmin = state.currentUser.role === 'Admin';
    desc.textContent = isAdmin
      ? 'Viewing all campus booking requests (Admin view includes borrower IDs and campus emails).'
      : 'Viewing your own booking requests (Pending, Approved, Rejected).';

    var headRow = document.getElementById('history-table-head');
    headRow.innerHTML = '';
    var columns = isAdmin
      ? ['Room / Lab', 'Date & Time', 'Purpose', 'Borrower (Admin Only)', 'Status', 'Notes']
      : ['Room / Lab', 'Date & Time', 'Purpose', 'Status', 'Notes'];

    columns.forEach(function (col) {
      headRow.appendChild(el('th', null, col));
    });

    var visible = Logic.getVisibleBookingsForUser(state.bookings, state.currentUser)
      .filter(function (bk) {
        return state.historyStatusFilter === 'All' || bk.status === state.historyStatusFilter;
      })
      .sort(function (a, b) {
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });

    var tbody = document.getElementById('history-table-body');
    var empty = document.getElementById('history-empty');
    tbody.innerHTML = '';

    if (visible.length === 0) {
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    visible.forEach(function (bk) {
      var tr = document.createElement('tr');
      tr.appendChild(el('td', null, Logic.getRoomName(bk.roomId)));

      var dtCell = document.createElement('td');
      dtCell.appendChild(el('div', null, Logic.formatDateDMY(bk.date)));
      dtCell.appendChild(el('span', 'cell-sub', bk.startTime + ' – ' + bk.endTime));
      tr.appendChild(dtCell);

      tr.appendChild(el('td', null, bk.purpose));

      if (isAdmin) {
        var borrowerCell = document.createElement('td');
        borrowerCell.appendChild(el('div', null, bk.borrowerName));
        borrowerCell.appendChild(el('span', 'cell-sub', 'ID: ' + bk.borrowerId + ' · ' + bk.borrowerEmail));
        tr.appendChild(borrowerCell);
      }

      var statusCell = document.createElement('td');
      statusCell.appendChild(el('span', statusBadgeClass(bk.status), bk.status));
      tr.appendChild(statusCell);

      tr.appendChild(el('td', null, bk.adminNote || '—'));
      tbody.appendChild(tr);
    });
  }

  function renderAdminView() {
    var listEl = document.getElementById('admin-queue-list');
    var emptyEl = document.getElementById('admin-empty');
    var alertEl = document.getElementById('admin-alert');

    listEl.innerHTML = '';
    var pending = state.bookings.filter(function (bk) {
      return bk.status === 'Pending';
    });

    if (pending.length === 0) {
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    pending.forEach(function (bk) {
      var card = el('article', 'card admin-card');

      var info = el('div', 'admin-card-info');
      var title = el('h3', 'admin-card-title');
      title.appendChild(document.createTextNode(Logic.getRoomName(bk.roomId) + ' · ' + bk.purpose));
      title.appendChild(el('span', statusBadgeClass('Pending'), 'Pending'));
      info.appendChild(title);

      var meta = el('div', 'admin-meta-grid');

      var m1 = el('div');
      m1.appendChild(el('span', 'admin-meta-label', 'Schedule'));
      m1.appendChild(document.createTextNode(Logic.formatDateDMY(bk.date) + ' · ' + bk.startTime + ' – ' + bk.endTime));
      meta.appendChild(m1);

      var m2 = el('div');
      m2.appendChild(el('span', 'admin-meta-label', 'Borrower Name'));
      m2.appendChild(document.createTextNode(bk.borrowerName));
      meta.appendChild(m2);

      var m3 = el('div');
      m3.appendChild(el('span', 'admin-meta-label', 'Student / Lecturer ID'));
      m3.appendChild(document.createTextNode(bk.borrowerId));
      meta.appendChild(m3);

      var m4 = el('div');
      m4.appendChild(el('span', 'admin-meta-label', 'Campus Email'));
      m4.appendChild(document.createTextNode(bk.borrowerEmail));
      meta.appendChild(m4);

      info.appendChild(meta);
      card.appendChild(info);

      var actions = el('div', 'admin-card-actions');
      var approveBtn = el('button', 'btn btn-approve btn-sm', 'Approve');
      approveBtn.type = 'button';
      approveBtn.addEventListener('click', function () {
        var res = Logic.reviewBookingRequest(bk.id, 'Approved', state.bookings, 'Approved by Admin');
        if (!res.ok) {
          alertEl.textContent = res.message;
          alertEl.className = 'alert alert-error';
          alertEl.classList.remove('hidden');
          return;
        }
        alertEl.classList.add('hidden');
        state.bookings = res.bookings;
        saveBookings();
        renderAuthHeader();
        renderAdminView();
        showToast('Booking approved for ' + Logic.getRoomName(bk.roomId) + '.');
      });

      var rejectBtn = el('button', 'btn btn-reject btn-sm', 'Reject');
      rejectBtn.type = 'button';
      rejectBtn.addEventListener('click', function () {
        var res = Logic.reviewBookingRequest(bk.id, 'Rejected', state.bookings, 'Rejected by Admin');
        if (!res.ok) {
          alertEl.textContent = res.message;
          alertEl.className = 'alert alert-error';
          alertEl.classList.remove('hidden');
          return;
        }
        alertEl.classList.add('hidden');
        state.bookings = res.bookings;
        saveBookings();
        renderAuthHeader();
        renderAdminView();
        showToast('Booking rejected.');
      });

      actions.appendChild(approveBtn);
      actions.appendChild(rejectBtn);
      card.appendChild(actions);

      listEl.appendChild(card);
    });
  }

  function renderCurrentView() {
    if (state.activeTab === 'schedule') renderScheduleView();
    else if (state.activeTab === 'book') renderBookView();
    else if (state.activeTab === 'history') renderHistoryView();
    else if (state.activeTab === 'admin') renderAdminView();
  }

  function openAuthModal() {
    document.getElementById('login-error').classList.add('hidden');
    document.getElementById('auth-modal').classList.remove('hidden');
    document.getElementById('login-email').focus();
  }

  function closeAuthModal() {
    document.getElementById('auth-modal').classList.add('hidden');
  }

  function handleLoginSuccess(user) {
    state.currentUser = user;
    saveUser();
    prefillBookingIdentityFromUser();
    closeAuthModal();
    renderAuthHeader();
    renderCurrentView();
    showToast('Signed in as ' + user.name + ' (' + user.role + ').');
  }

  function bindEvents() {
    document.querySelectorAll('.nav-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    document.getElementById('btn-auth-toggle').addEventListener('click', function () {
      if (state.currentUser) {
        state.currentUser = null;
        saveUser();
        prefillBookingIdentityFromUser();
        renderAuthHeader();
        renderCurrentView();
        showToast('Signed out.');
      } else {
        openAuthModal();
      }
    });

    document.getElementById('btn-gate-signin').addEventListener('click', openAuthModal);
    document.getElementById('btn-history-signin').addEventListener('click', openAuthModal);
    document.getElementById('btn-close-auth').addEventListener('click', closeAuthModal);

    document.getElementById('auth-modal').addEventListener('click', function (e) {
      if (e.target.id === 'auth-modal') closeAuthModal();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !document.getElementById('auth-modal').classList.contains('hidden')) {
        closeAuthModal();
      }
    });

    document.getElementById('login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var email = document.getElementById('login-email').value;
      var password = document.getElementById('login-password').value;
      var errEl = document.getElementById('login-error');

      var res = Logic.authenticateUser(email, password);
      if (!res.ok) {
        errEl.textContent = res.message;
        errEl.classList.remove('hidden');
        return;
      }
      errEl.classList.add('hidden');
      handleLoginSuccess(res.user);
    });

    document.querySelectorAll('.demo-account-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var email = btn.getAttribute('data-demo-email');
        var pass = btn.getAttribute('data-demo-pass');
        var res = Logic.authenticateUser(email, pass);
        if (res.ok) handleLoginSuccess(res.user);
      });
    });

    document.getElementById('btn-reset-demo').addEventListener('click', function () {
      state.bookings = Logic.createSeedBookings();
      state.filterDate = Logic.getTodayDateString();
      state.filterStart = '10:00';
      state.filterEnd = '12:00';
      saveBookings();
      renderAuthHeader();
      renderCurrentView();
      showToast('Demo data reset to initial sample schedule.');
    });

    // Schedule filters
    ['filter-date', 'filter-start', 'filter-end'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () {
        state.filterDate = document.getElementById('filter-date').value;
        state.filterStart = document.getElementById('filter-start').value;
        state.filterEnd = document.getElementById('filter-end').value;
        renderScheduleView();
      });
    });

    // Live preview in Booking Form
    ['bk-room', 'bk-date'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', renderSlotPreview);
    });

    // Booking Form Submission
    document.getElementById('booking-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var alertEl = document.getElementById('booking-form-alert');

      var payload = {
        userId: state.currentUser ? state.currentUser.id : null,
        borrowerName: document.getElementById('bk-name').value,
        borrowerId: document.getElementById('bk-id').value,
        borrowerEmail: document.getElementById('bk-email').value,
        roomId: document.getElementById('bk-room').value,
        date: document.getElementById('bk-date').value,
        startTime: document.getElementById('bk-start').value,
        endTime: document.getElementById('bk-end').value,
        purpose: document.getElementById('bk-purpose').value
      };

      var result = Logic.createBookingRequest(payload, state.bookings);
      if (!result.ok) {
        alertEl.textContent = result.message;
        alertEl.className = 'alert alert-error';
        alertEl.classList.remove('hidden');
        return;
      }

      state.bookings.unshift(result.booking);
      saveBookings();
      renderAuthHeader();
      renderSlotPreview();

      alertEl.textContent =
        'Booking request submitted with status Pending for ' +
        Logic.getRoomName(result.booking.roomId) +
        ' (' +
        Logic.formatDateDMY(result.booking.date) +
        ' ' +
        result.booking.startTime +
        '–' +
        result.booking.endTime +
        ').';
      alertEl.className = 'alert alert-success';
      alertEl.classList.remove('hidden');
      document.getElementById('bk-purpose').value = '';
      showToast('Booking request submitted (Pending).');
    });

    // History filter pills
    document.querySelectorAll('.pill-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.historyStatusFilter = btn.getAttribute('data-status-filter');
        document.querySelectorAll('.pill-btn').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderHistoryView();
      });
    });
  }

  function init() {
    loadState();
    populateRoomSelect();
    bindEvents();
    renderAuthHeader();
    renderCurrentView();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
