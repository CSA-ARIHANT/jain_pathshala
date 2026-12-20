-- Jain Pathshala v20: offline / online / both mode for students & teachers
-- Additive + idempotent. Run AFTER supabase/student-source-lock.sql (v19). Run BEFORE uploading v20 website files.

-- Students: manual choice (mode_override) wins; else automatic (auto_mode, from attendance); else source.
alter table public.students add column if not exists mode_override text;
alter table public.students drop constraint if exists students_mode_override_check;
alter table public.students add constraint students_mode_override_check
  check (mode_override is null or mode_override in ('offline','online','both'));

alter table public.students add column if not exists auto_mode text;
alter table public.students drop constraint if exists students_auto_mode_check;
alter table public.students add constraint students_auto_mode_check
  check (auto_mode is null or auto_mode in ('offline','online','both'));

-- Attendance: how the student attended that class. Existing rows stay 'offline'.
alter table public.attendance add column if not exists mode text not null default 'offline';
alter table public.attendance drop constraint if exists attendance_mode_check;
alter table public.attendance add constraint attendance_mode_check
  check (mode in ('offline','online'));

-- Teachers
alter table public.teachers add column if not exists mode_override text;
alter table public.teachers drop constraint if exists teachers_mode_override_check;
alter table public.teachers add constraint teachers_mode_override_check
  check (mode_override is null or mode_override in ('offline','online','both'));

alter table public.teachers add column if not exists auto_mode text;
alter table public.teachers drop constraint if exists teachers_auto_mode_check;
alter table public.teachers add constraint teachers_auto_mode_check
  check (auto_mode is null or auto_mode in ('offline','online','both'));
