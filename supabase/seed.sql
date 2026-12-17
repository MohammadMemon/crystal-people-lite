-- Sample historical check-ins so Employee timelines and Manager context work immediately.
insert into reviews (employee_id, employee_name, manager_name, review_month, output_quality, attendance, teamwork, comment, created_at)
values
  ('emp-1', 'Aarav Mehta', 'Priya Sharma', '2026-09', 3, 2, 4, 'Strong handover notes during evening dispatch, but arrived 15-20 minutes late three times this month. Needs tighter morning punctuality.', '2026-09-28T10:30:00Z'),
  ('emp-1', 'Aarav Mehta', 'Priya Sharma', '2026-10', 4, 3, 4, 'Punctuality improved noticeably after switching shift prep. Cold-chain temperature logs had zero missed entries.', '2026-10-29T11:15:00Z'),
  ('emp-1', 'Aarav Mehta', 'Priya Sharma', '2026-11', 5, 4, 5, 'Led the weekend chiller audit without escalations and mentored two new dispatchers on dock sealing.', '2026-11-28T14:00:00Z'),
  ('emp-2', 'Sneha Nair', 'Priya Sharma', '2026-10', 4, 5, 4, 'Zero absences and fast turnaround on reefer route manifests. Could speak up earlier when carrier delays happen.', '2026-10-28T09:45:00Z'),
  ('emp-2', 'Sneha Nair', 'Priya Sharma', '2026-11', 4, 5, 5, 'Proactively flagged a Mumbai-Pune lane delay two hours ahead, saving a perishable pharma load.', '2026-11-27T16:20:00Z'),
  ('emp-3', 'Rohan Verma', 'Priya Sharma', '2026-11', 3, 4, 3, 'Consistent shift attendance. Warehouse pallet labeling had two minor batch-code errors; double-check before sign-off.', '2026-11-29T12:10:00Z'),
  ('emp-4', 'Kavya Iyer', 'Priya Sharma', '2026-11', 5, 5, 4, 'Completed all 42 QA calibration checks ahead of schedule with clean documentation.', '2026-11-26T15:00:00Z'),
  ('emp-5', 'Vikram Joshi', 'Priya Sharma', '2026-11', 4, 3, 4, 'Reliable on emergency night dispatches. One unscheduled leave without prior notice; please update the shift sheet early.', '2026-11-30T10:00:00Z');
