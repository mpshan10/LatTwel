const { PGlite } = require('@electric-sql/pglite')
const assert = require('node:assert/strict')
const db = new PGlite()
const sql = (s) => db.exec(s)
const read = (f) =>
  require('fs').readFileSync('supabase/migrations/' + f + '.sql', 'utf8')
const [v, w, v2, w2, o, o2] = Array.from({ length: 6 }, () =>
  crypto.randomUUID()
)
const as = (id) => sql("set role authenticated;set test.uid='" + id + "'")
;(async () => {
  await sql(`create role anon;create role authenticated;create schema auth;create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
create function auth.role() returns text language sql as $$select current_user::text$$;
create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(name text,bucket_id text,owner_id text,metadata jsonb);
alter table storage.objects enable row level security;
grant usage on schema auth,storage to authenticated,anon;
grant select on storage.objects to authenticated,anon;`)
  await sql(
    read('0001_core_schema_and_skills').replace(
      'create extension if not exists "pgcrypto";',
      ''
    )
  )
  await sql(read('0002_learning_assessments'))
  await sql(read('0003_rpcs_and_triggers'))
  await sql(read('0004_rls_and_grants'))
  await sql(read('0005_seed_catalog'))
  await sql(read('0006_harden_function_grants'))
  await sql(read('0007_handmade_opportunities'))
  await sql('grant insert on storage.objects to authenticated')
  await sql(`insert into auth.users values ('${v}'),('${v2}'),('${w}'),('${w2}');
insert into profiles(id,name,role,skills,is_work_ready,daily_minutes) values ('${v}','V','vendor','{}',false,30),('${v2}','V2','vendor','{}',false,30),('${w}','W','worker',array['crochet'],true,60),('${w2}','W2','worker',array['crochet'],true,60);
insert into opportunities(id,vendor_id,title,quantity,pay_amount_mmk,daily_minutes_needed,deadline_date)
values ('${o}','${v}','Handmade Crochet Coasters',1,3000,30,current_date),('${o2}','${v}','Crochet Flowers',1,3000,30,current_date);
`)
  const rows = async (s) => (await db.query(s)).rows
  const apply = async (worker, opportunity) => {
    const [row] = await rows(`insert into applications(worker_id,opportunity_id,status,worker_message,deadline_confirmed)
      values ('${worker}','${opportunity}','applied','Available',true) returning id`)
    return row.id
  }
  await sql('set role anon')
  await assert.rejects(sql('select * from applications order by created_at desc'), /permission denied for table applications/)
  await sql('select * from opportunities; select her_directory(); select her_impact()')
  await as(w)
  await assert.rejects(apply(w2, o), /row-level security/)
  await assert.rejects(sql("insert into applications(id) values (gen_random_uuid())"), /permission denied/)
  const a = await apply(w, o)
  const c = await apply(w, o2)
  const publish = (id, provider) =>
    sql(`insert into opportunities(vendor_id,title,quantity,pay_amount_mmk,daily_minutes_needed,deadline_date,material_provider,delivery_method)
    values ('${id}','Crochet Flowers',15,60000,30,current_date+5,'${provider}','vendor_pickup')`)
  await assert.rejects(publish(w, 'worker'), /row-level security/)
  await as(v)
  await assert.rejects(publish(v, 'other'), /check constraint/)
  await publish(v, 'worker')
  await as(w2)
  const b = await apply(w2, o)
  assert.equal((await rows('select * from applications')).length, 1)
  await as(v2)
  await assert.rejects(apply(v2, o), /row-level security/)
  assert.equal((await rows('select * from applications')).length, 0)
  await assert.rejects(sql(`select assign_application('${a}')`), /unavailable/)
  await as(v)
  assert.equal(
    (await rows("select * from her_directory() p where p->>'role'='worker'"))
      .length,
    2
  )
  await sql(
    `select reject_application('${c}');select assign_application('${a}')`
  )
  assert.equal(
    (await rows("select * from applications where status='not_selected'"))
      .length,
    2
  )
  await assert.rejects(sql(`select assign_application('${b}')`), /unavailable/)
  await as(w)
  const path = `work-submissions/${w}/${a}/photo.webp`
  const upload = `insert into storage.objects values ('${path}','her-uploads','${w}','{"mimetype":"image/webp","size":2097152}')`
  const submit = `update applications set status='submitted',submission_notes='done',submission_image_url='${path}' where id='${a}'`
  await assert.rejects(sql(submit), /saved photo/)
  await as(w2)
  await assert.rejects(sql(upload), /row-level security/)
  await as(w)
  await sql(upload)
  await sql(submit)
  assert.equal((await rows('select * from storage.objects')).length, 1)
  await assert.rejects(
    sql(`select approve_application_payout('${a}')`),
    /Vendor/
  )
  await as(v)
  assert.equal((await rows('select * from storage.objects')).length, 1)
  await sql(`select approve_application_payout('${a}')`)
  await assert.rejects(
    sql(`select approve_application_payout('${a}')`),
    /unavailable/
  )
  assert.equal(
    (
      await rows(
        "select * from applications where status='paid' and submitted_at is not null and submission_notes='done' and submission_image_url is not null"
      )
    ).length,
    1
  )
  await as(v2)
  assert.equal((await rows('select * from storage.objects')).length, 0)
  assert.equal(
    (await rows("select * from her_directory() p where p->>'role'='worker'"))
      .length,
    0
  )
  const ledger = 'select amount_mmk, status from payout_transactions'
  assert.equal((await rows(ledger)).length, 0)
  for (const id of [v, w]) {
    await as(id)
    assert.deepEqual(await rows(ledger), [{ amount_mmk: 3000, status: 'recorded' }])
    await assert.rejects(sql('delete from payout_transactions'), /permission denied/)
  }
  await sql("reset test.uid; set role anon")
  const report = (await rows('select her_impact() report'))[0].report
  assert.equal(report.total_compensation_mmk, 3000)
  console.log('SQL checks passed', report)
})()
  .catch((e) => {
    console.log(e.message, e.position, e.hint)
    process.exitCode = 1
  })
  .finally(() => db.close())
