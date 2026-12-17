-- Learning Checklists, Staff-Reviewed Assessments, and Private Storage Buckets

-- Trusted Auth app_metadata check: {"learning_assessor": true}
create or replace function public.is_learning_assessor()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt())->'app_metadata'->'learning_assessor' = 'true'::jsonb, false);
$$;

create table if not exists public.learning_checklists (
  worker_id uuid not null references public.profiles(id) on delete cascade,
  module_id uuid not null references public.learning_modules(id) on delete cascade,
  checked integer[] not null default '{}',
  primary key (worker_id, module_id)
);

create table if not exists public.learning_assessments (
  id uuid primary key,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  module_id uuid not null references public.learning_modules(id) on delete cascade,
  checked integer[] not null,
  photographs text[] not null check (cardinality(photographs) between 1 and 3),
  notes text not null default '' check (length(notes) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'revision')),
  submitted_at timestamptz not null default now(),
  reviewer_id uuid references auth.users(id),
  reviewed_at timestamptz,
  feedback text not null default '' check (length(feedback) <= 2000)
);

create unique index if not exists learning_one_active_attempt
  on public.learning_assessments(worker_id, module_id)
  where status in ('pending', 'approved');

create index if not exists learning_attempt_history
  on public.learning_assessments(worker_id, module_id, submitted_at desc);

create index if not exists idx_learning_checklists_module
  on public.learning_checklists(module_id);

create index if not exists idx_learning_assessments_module
  on public.learning_assessments(module_id);

create index if not exists idx_learning_assessments_reviewer
  on public.learning_assessments(reviewer_id);

-- Private Storage Buckets
insert into storage.buckets (id, name, public)
values ('her-uploads', 'her-uploads', false)
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'learning-evidence',
  'learning-evidence',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
