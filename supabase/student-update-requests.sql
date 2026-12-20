-- Jain Pathshala v23: parent-requested corrections to a student's details.
-- Additive migration, safe to run more than once. Run BEFORE uploading the v23 website files.
-- Parents never write to `students` directly: the Edge Function stores a request here and
-- the change is applied only when an Admin / Teacher approves it.

create table if not exists public.student_update_requests (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  student_name text,
  proposed jsonb not null,                       -- only the fields the parent wants changed
  previous jsonb not null default '{}'::jsonb,   -- their values at the time of the request
  parent_note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by text,
  reviewed_role text,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now()
);

create index if not exists student_update_requests_status_created_idx
  on public.student_update_requests(status, created_at desc);
create index if not exists student_update_requests_student_idx
  on public.student_update_requests(student_id, created_at desc);

alter table public.student_update_requests enable row level security;
-- Deliberately NO anon/authenticated policies: all access goes through the Edge Function
-- (service-role key on the server).

create or replace function public.approve_student_update(
  p_request_id uuid,
  p_reviewed_by text,
  p_reviewed_role text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.student_update_requests%rowtype;
  p jsonb;
begin
  select * into req from public.student_update_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if req.status <> 'pending' then raise exception 'Request is no longer pending'; end if;
  p := req.proposed;

  -- Only these columns can ever be changed by a parent request (explicit allow-list).
  update public.students set
    name         = case when p ? 'name'         then coalesce(nullif(p->>'name',''), name) else name end,
    dob          = case when p ? 'dob'          then nullif(p->>'dob','')::date else dob end,
    class        = case when p ? 'class'        then nullif(p->>'class','') else class end,
    gotra        = case when p ? 'gotra'        then nullif(p->>'gotra','') else gotra end,
    blood_group  = case when p ? 'blood_group'  then nullif(p->>'blood_group','') else blood_group end,
    email        = case when p ? 'email'        then nullif(p->>'email','') else email end,
    father_name  = case when p ? 'father_name'  then nullif(p->>'father_name','') else father_name end,
    father_phone = case when p ? 'father_phone' then nullif(p->>'father_phone','') else father_phone end,
    mother_name  = case when p ? 'mother_name'  then nullif(p->>'mother_name','') else mother_name end,
    mother_phone = case when p ? 'mother_phone' then nullif(p->>'mother_phone','') else mother_phone end,
    address      = case when p ? 'address'      then nullif(p->>'address','') else address end
  where id::text = req.student_id;

  if not found then raise exception 'Student no longer exists'; end if;

  update public.student_update_requests
  set status = 'approved', reviewed_by = p_reviewed_by, reviewed_role = p_reviewed_role, reviewed_at = now()
  where id = p_request_id;

  return jsonb_build_object('request_id', p_request_id, 'student_id', req.student_id, 'status', 'approved');
end;
$$;

revoke all on function public.approve_student_update(uuid,text,text) from public;
revoke all on function public.approve_student_update(uuid,text,text) from anon;
revoke all on function public.approve_student_update(uuid,text,text) from authenticated;
grant execute on function public.approve_student_update(uuid,text,text) to service_role;
