-- ============================================================================
-- Optional Starter Global Event Templates (Safe non-club-specific templates)
-- ============================================================================

insert into public.event_templates (club_id, name, category, description, default_checklist, default_tasks)
values
  (
    null,
    'College Tech Hackathon',
    'Technical',
    '24-hour student hackathon checklist and core logistics tasks.',
    '["Confirm auditorium & lab booking", "Publish registration form", "Finalize mentor & judge panel", "Arrange Wi-Fi & power strips", "Order participant badges & swag"]'::jsonb,
    '[{"title": "Book main auditorium & breakout rooms", "priority": "high"}, {"title": "Confirm sponsors & prize pool", "priority": "high"}, {"title": "Prepare judging rubric sheet", "priority": "medium"}, {"title": "Coordinate catering & midnight snacks", "priority": "medium"}]'::jsonb
  ),
  (
    null,
    'Guest Speaker Workshop',
    'Workshop',
    'Standard 2-hour hands-on seminar and Q&A event template.',
    '["Confirm speaker bio & slides", "Test projector & mic setup", "Send reminder email to registrants", "Prepare feedback QR form"]'::jsonb,
    '[{"title": "Design event poster & social post", "priority": "medium"}, {"title": "Reserve seminar hall & AV support", "priority": "high"}, {"title": "Print speaker welcome note & certificate", "priority": "low"}]'::jsonb
  )
on conflict do nothing;
