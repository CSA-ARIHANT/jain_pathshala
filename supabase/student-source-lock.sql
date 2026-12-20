-- Jain Pathshala v19: offline/online student separation + one-time teacher edit lock
-- Additive migration. Safe to run once (idempotent). Run BEFORE uploading v19 website files.

alter table public.students
  add column if not exists source text not null default 'offline';
alter table public.students
  drop constraint if exists students_source_check;
alter table public.students
  add constraint students_source_check check (source in ('online','offline'));

alter table public.students
  add column if not exists edit_locked boolean not null default false;

-- Students that were already approved from online admission requests -> mark as online.
update public.students s
set source = 'online'
from public.parent_registration_requests r
where r.status = 'approved'
  and r.student_id = s.id::text;

-- Approving an online admission now marks the new student as 'online'.
create or replace function public.approve_parent_registration(
  p_request_id uuid,
  p_reviewed_by text,
  p_reviewed_role text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.parent_registration_requests%rowtype;
  new_student_id text;
begin
  select * into req
  from public.parent_registration_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Application not found';
  end if;
  if req.status <> 'pending' then
    raise exception 'Application is no longer pending';
  end if;

  insert into public.students (
    salutation, name, father_name, father_phone, mother_name, mother_phone,
    dob, class, gotra, blood_group, email, joining_date, address, source
  ) values (
    req.salutation, req.name, nullif(req.father_name,''), nullif(req.father_phone,''),
    nullif(req.mother_name,''), nullif(req.mother_phone,''), req.dob, nullif(req.class,''),
    nullif(req.gotra,''), nullif(req.blood_group,''), nullif(req.email,''),
    current_date, nullif(req.address,''), 'online'
  ) returning id::text into new_student_id;

  update public.parent_registration_requests
  set status='approved', student_id=new_student_id,
      reviewed_by=p_reviewed_by, reviewed_role=p_reviewed_role,
      reviewed_at=now()
  where id=p_request_id;

  return jsonb_build_object('request_id',p_request_id,'student_id',new_student_id,'status','approved');
end;
$$;

revoke all on function public.approve_parent_registration(uuid,text,text) from public;
revoke all on function public.approve_parent_registration(uuid,text,text) from anon;
revoke all on function public.approve_parent_registration(uuid,text,text) from authenticated;
grant execute on function public.approve_parent_registration(uuid,text,text) to service_role;
