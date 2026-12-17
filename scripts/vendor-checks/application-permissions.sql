-- Read-only deployment checks for migrations 0001 through 0007.
-- Run with a database reviewer account. No application records are queried.
select c.relname, c.relrowsecurity as rls_enabled, p.policyname, p.roles,
       p.cmd, p.qual, p.with_check
from pg_class c
left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
where c.oid in ('public.applications'::regclass, 'public.payout_transactions'::regclass)
order by c.relname, p.cmd;

-- Table INSERT/UPDATE should both be false. Check effective column rights below.
select r.rolname, has_table_privilege(r.oid, 'public.applications', 'SELECT') as can_read,
       has_table_privilege(r.oid, 'public.applications', 'INSERT') as full_insert,
       has_table_privilege(r.oid, 'public.applications', 'UPDATE') as full_update,
       has_table_privilege(r.oid, 'public.applications', 'DELETE') as can_delete,
       has_table_privilege(r.oid, 'public.payout_transactions', 'SELECT') as ledger_read
from pg_roles r where r.rolname in ('anon', 'authenticated');

select r.rolname, a.attname,
       has_column_privilege(r.oid, a.attrelid, a.attnum, 'SELECT') as can_read,
       has_column_privilege(r.oid, a.attrelid, a.attnum, 'INSERT') as can_insert,
       has_column_privilege(r.oid, a.attrelid, a.attnum, 'UPDATE') as can_update
from pg_roles r cross join pg_attribute a
where r.rolname in ('anon', 'authenticated') and a.attrelid = 'public.applications'::regclass
  and a.attnum > 0 and not a.attisdropped
order by r.rolname, a.attnum;

-- The internal helper should be inaccessible to both roles.
select p.oid::regprocedure as routine, p.prosecdef as security_definer,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anonymous_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as signed_in_execute
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('assign_application', 'reject_application',
                    'approve_application_payout', 'her_vendor_application');
