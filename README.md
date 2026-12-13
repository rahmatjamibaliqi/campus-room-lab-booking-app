# Campus Room & Lab Booking App (MVP Prototype)

A responsive, dummy-data web prototype for campus room and laboratory scheduling.

## First-Release Scope (MVP)
1. **Simulated Login**: Student, Lecturer, and Admin roles using SHA-256 hashed passwords (`Campus SSO` planned for future release).
2. **Room & Lab Schedule**: View `Available` / `Booked` status for a selected date and time window.
3. **Booking Request Form**: Submit room/lab, date, start time, end time, and purpose, with automatic rejection (`Schedule conflict`) when overlapping an approved booking.
4. **Admin Approval (Single Level)**: Approve or reject pending requests.
5. **Booking History**: Track `Pending`, `Approved`, and `Rejected` bookings.

## Out of Scope (Next Releases)
- Payments / billing
- Multi-level dean/faculty approvals
- Automated WhatsApp notifications
- QR check-in
- Real backend / Campus SSO integration

## Privacy Protection
- Collects only **Name**, **Student/Lecturer ID (NIM/NIDN)**, and **Campus Email**.
- **Public schedule** shows only status (`Available` / `Booked`) and activity name.
- **Student/Lecturer IDs and Campus Emails** are visible only to **Admin** (plus a user's own booking history).
- Passwords in dummy auth data are stored as **SHA-256 hashes**.

## Demo Accounts
- **Student**: `nadia.putri@campus.edu` / `student123` (ID: `2201450012`)
- **Lecturer**: `dr.ahmad@campus.edu` / `lecturer123` (ID: `0014088502`)
- **Admin**: `admin.facilities@campus.edu` / `admin123` (ID: `ADM-001`)

## Sample Conflict Test Case
- By default, **Lab 1** has an `Approved` booking today from `09:00` to `11:00`.
- Submitting a request for **Lab 1** today from `10:00` to `12:00` is rejected with `Schedule conflict`.

## Running the Prototype & Tests
- Open `index.html` directly in any modern browser, or serve locally:
  ```powershell
  python -m http.server 8080
  ```
- Run unit tests:
  ```powershell
  node --test "bookingLogic.test.mjs"
  ```
