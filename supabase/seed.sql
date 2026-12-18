-- Built-in checklist templates (read-only; organizations copy them to customise)
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000001', null, 'Complete wedding checklist', 'All 8 phases, 12 months before to after the wedding', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, category, priority, phase, offset_days, position) values
('00000000-0000-0000-0000-000000000001', 'Finalize wedding budget', 'finance', 'high', '12 months before', -365, 0),
('00000000-0000-0000-0000-000000000001', 'Shortlist wedding venues', 'venue', 'medium', '12 months before', -365, 1),
('00000000-0000-0000-0000-000000000001', 'Book wedding venue', 'venue', 'urgent', '12 months before', -365, 2),
('00000000-0000-0000-0000-000000000001', 'Finalize wedding planner', 'other', 'medium', '12 months before', -365, 3),
('00000000-0000-0000-0000-000000000001', 'Prepare guest estimate', 'guest_management', 'medium', '12 months before', -365, 4),
('00000000-0000-0000-0000-000000000001', 'Book photographer', 'photography', 'high', '12 months before', -365, 5),
('00000000-0000-0000-0000-000000000001', 'Book cinematographer', 'videography', 'high', '12 months before', -365, 6),
('00000000-0000-0000-0000-000000000001', 'Finalize wedding theme', 'decoration', 'medium', '12 months before', -365, 7),
('00000000-0000-0000-0000-000000000001', 'Book caterer', 'catering', 'high', '12 months before', -365, 8),
('00000000-0000-0000-0000-000000000001', 'Book decorator', 'decoration', 'high', '12 months before', -365, 9),
('00000000-0000-0000-0000-000000000001', 'Finalize wedding invitations design', 'invitations', 'medium', '9 months before', -270, 10),
('00000000-0000-0000-0000-000000000001', 'Shortlist bridal outfits', 'bridal_wear', 'medium', '9 months before', -270, 11),
('00000000-0000-0000-0000-000000000001', 'Shortlist groom outfits', 'groom_wear', 'medium', '9 months before', -270, 12),
('00000000-0000-0000-0000-000000000001', 'Book makeup artist', 'makeup_styling', 'high', '9 months before', -270, 13),
('00000000-0000-0000-0000-000000000001', 'Finalize entertainment', 'entertainment', 'medium', '9 months before', -270, 14),
('00000000-0000-0000-0000-000000000001', 'Finalize accommodation', 'accommodation', 'medium', '9 months before', -270, 15),
('00000000-0000-0000-0000-000000000001', 'Finalize transportation', 'transportation', 'medium', '9 months before', -270, 16),
('00000000-0000-0000-0000-000000000001', 'Finalize guest list', 'guest_management', 'high', '6 months before', -180, 17),
('00000000-0000-0000-0000-000000000001', 'Book invitation printing', 'invitations', 'medium', '6 months before', -180, 18),
('00000000-0000-0000-0000-000000000001', 'Finalize stage design', 'decoration', 'medium', '6 months before', -180, 19),
('00000000-0000-0000-0000-000000000001', 'Finalize food menu', 'catering', 'medium', '6 months before', -180, 20),
('00000000-0000-0000-0000-000000000001', 'Plan pre-wedding events', 'rituals_ceremonies', 'medium', '6 months before', -180, 21),
('00000000-0000-0000-0000-000000000001', 'Finalize wedding photography schedule', 'photography', 'medium', '6 months before', -180, 22),
('00000000-0000-0000-0000-000000000001', 'Arrange guest accommodation', 'accommodation', 'medium', '6 months before', -180, 23),
('00000000-0000-0000-0000-000000000001', 'Send invitations', 'invitations', 'high', '3 months before', -90, 24),
('00000000-0000-0000-0000-000000000001', 'Confirm all vendors', 'logistics', 'high', '3 months before', -90, 25),
('00000000-0000-0000-0000-000000000001', 'Finalize decoration designs', 'decoration', 'medium', '3 months before', -90, 26),
('00000000-0000-0000-0000-000000000001', 'Finalize event-wise schedules', 'logistics', 'medium', '3 months before', -90, 27),
('00000000-0000-0000-0000-000000000001', 'Confirm guest transportation', 'transportation', 'medium', '3 months before', -90, 28),
('00000000-0000-0000-0000-000000000001', 'Finalize entertainment schedule', 'entertainment', 'medium', '3 months before', -90, 29),
('00000000-0000-0000-0000-000000000001', 'Arrange gifts and hampers', 'guest_management', 'medium', '3 months before', -90, 30),
('00000000-0000-0000-0000-000000000001', 'Confirm vendor payments', 'finance', 'high', '1 month before', -30, 31),
('00000000-0000-0000-0000-000000000001', 'Finalize guest count', 'guest_management', 'high', '1 month before', -30, 32),
('00000000-0000-0000-0000-000000000001', 'Finalize seating arrangements', 'guest_management', 'medium', '1 month before', -30, 33),
('00000000-0000-0000-0000-000000000001', 'Confirm hotel bookings', 'accommodation', 'medium', '1 month before', -30, 34),
('00000000-0000-0000-0000-000000000001', 'Confirm all event timelines', 'logistics', 'medium', '1 month before', -30, 35),
('00000000-0000-0000-0000-000000000001', 'Conduct final vendor meeting', 'logistics', 'high', '1 month before', -30, 36),
('00000000-0000-0000-0000-000000000001', 'Prepare emergency contact list', 'logistics', 'medium', '1 month before', -30, 37),
('00000000-0000-0000-0000-000000000001', 'Confirm all vendors', 'logistics', 'urgent', '7 days before', -7, 38),
('00000000-0000-0000-0000-000000000001', 'Share final schedules', 'logistics', 'high', '7 days before', -7, 39),
('00000000-0000-0000-0000-000000000001', 'Confirm transportation', 'transportation', 'high', '7 days before', -7, 40),
('00000000-0000-0000-0000-000000000001', 'Check all decorations', 'decoration', 'medium', '7 days before', -7, 41),
('00000000-0000-0000-0000-000000000001', 'Check sound and lighting', 'lighting_sound', 'medium', '7 days before', -7, 42),
('00000000-0000-0000-0000-000000000001', 'Prepare wedding-day kits', 'logistics', 'medium', '7 days before', -7, 43),
('00000000-0000-0000-0000-000000000001', 'Share team responsibilities', 'other', 'medium', '7 days before', -7, 44),
('00000000-0000-0000-0000-000000000001', 'Verify all pending payments', 'finance', 'high', '7 days before', -7, 45),
('00000000-0000-0000-0000-000000000001', 'Venue readiness inspection', 'venue', 'urgent', 'Wedding day', 0, 46),
('00000000-0000-0000-0000-000000000001', 'Decoration inspection', 'decoration', 'urgent', 'Wedding day', 0, 47),
('00000000-0000-0000-0000-000000000001', 'Sound and lighting check', 'lighting_sound', 'urgent', 'Wedding day', 0, 48),
('00000000-0000-0000-0000-000000000001', 'Vendor arrival confirmation', 'logistics', 'urgent', 'Wedding day', 0, 49),
('00000000-0000-0000-0000-000000000001', 'Guest welcome arrangements', 'guest_management', 'high', 'Wedding day', 0, 50),
('00000000-0000-0000-0000-000000000001', 'Bride and groom coordination', 'other', 'urgent', 'Wedding day', 0, 51),
('00000000-0000-0000-0000-000000000001', 'Event timeline monitoring', 'logistics', 'urgent', 'Wedding day', 0, 52),
('00000000-0000-0000-0000-000000000001', 'Photography and videography coordination', 'photography', 'high', 'Wedding day', 0, 53),
('00000000-0000-0000-0000-000000000001', 'Catering supervision', 'catering', 'high', 'Wedding day', 0, 54),
('00000000-0000-0000-0000-000000000001', 'Emergency issue management', 'logistics', 'urgent', 'Wedding day', 0, 55),
('00000000-0000-0000-0000-000000000001', 'Final venue inspection', 'venue', 'high', 'Wedding day', 0, 56),
('00000000-0000-0000-0000-000000000001', 'Final vendor payments', 'finance', 'high', 'After wedding', 7, 57),
('00000000-0000-0000-0000-000000000001', 'Return rented items', 'logistics', 'medium', 'After wedding', 7, 58),
('00000000-0000-0000-0000-000000000001', 'Collect vendor invoices', 'finance', 'medium', 'After wedding', 7, 59),
('00000000-0000-0000-0000-000000000001', 'Resolve pending issues', 'other', 'medium', 'After wedding', 7, 60),
('00000000-0000-0000-0000-000000000001', 'Client feedback', 'other', 'low', 'After wedding', 7, 61),
('00000000-0000-0000-0000-000000000001', 'Final expense report', 'finance', 'medium', 'After wedding', 7, 62),
('00000000-0000-0000-0000-000000000001', 'Project closure', 'other', 'low', 'After wedding', 7, 63);
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000100', null, '12 months before', 'Tasks for the 12 months before phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000100', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = '12 months before';
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000101', null, '9 months before', 'Tasks for the 9 months before phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000101', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = '9 months before';
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000102', null, '6 months before', 'Tasks for the 6 months before phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000102', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = '6 months before';
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000103', null, '3 months before', 'Tasks for the 3 months before phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000103', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = '3 months before';
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000104', null, '1 month before', 'Tasks for the 1 month before phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000104', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = '1 month before';
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000105', null, '7 days before', 'Tasks for the 7 days before phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000105', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = '7 days before';
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000106', null, 'Wedding day', 'Tasks for the wedding day phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000106', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = 'Wedding day';
insert into public.checklist_templates(id, organization_id, name, description, is_system) values ('00000000-0000-0000-0000-000000000107', null, 'After wedding', 'Tasks for the after wedding phase', true) on conflict do nothing;
insert into public.checklist_template_tasks(template_id, title, description, category, priority, phase, offset_days, position) select '00000000-0000-0000-0000-000000000107', title, description, category, priority, phase, offset_days, position from public.checklist_template_tasks where template_id = '00000000-0000-0000-0000-000000000001' and phase = 'After wedding';
