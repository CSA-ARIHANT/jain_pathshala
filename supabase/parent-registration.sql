-- Jain Pathshala: secure parent admission workflow
-- Additive migration only: does NOT alter existing tables or policies.
create table if not exists public.parent_registration_requests (
  id uuid primary key default gen_random_uuid(),
  salutation text not null check (salutation in ('Mr','Ms')),
  name text not null,
  dob date,
  class text,
  gotra text,
  blood_group text,
  school_name text,
  email text,
  father_name text,
  father_phone text,
  mother_name text,
  mother_phone text,
  address text,
  parent_note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  student_id text,
  reviewed_by text,
  reviewed_role text,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now()
);

create index if not exists parent_registration_requests_status_created_idx
  on public.parent_registration_requests(status, created_at desc);

alter table public.parent_registration_requests enable row level security;
-- Deliberately create NO anon/authenticated policies. All reads/writes go through
-- the Edge Function using its server-side service-role key.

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
    dob, class, gotra, blood_group, email, joining_date, address
  ) values (
    req.salutation, req.name, nullif(req.father_name,''), nullif(req.father_phone,''),
    nullif(req.mother_name,''), nullif(req.mother_phone,''), req.dob, nullif(req.class,''),
    nullif(req.gotra,''), nullif(req.blood_group,''), nullif(req.email,''),
    current_date, nullif(req.address,'')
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
