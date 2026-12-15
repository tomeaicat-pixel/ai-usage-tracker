// @vitest-environment node
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createDatabase, type TestDatabase } from './helpers/database'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

let db: TestDatabase
let before: Awaited<ReturnType<typeof readState>>
let after: typeof before

/** Everything the conversion must keep. Departments are shown by name. */
const readState = async () => ({
  departments: await db.admin('select name from departments order by name'),
  profiles: await db.admin(
    `select p.id, full_name, role, created_at, d.name as department
     from profiles p left join departments d on d.id = p.department_id order by full_name`,
  ),
  useCases: await db.admin(
    `select to_jsonb(u) - 'department_id' as use_case, d.name as department
     from use_cases u join departments d on d.id = u.department_id order by title`,
  ),
  constraints: await db.admin(
    `select conrelid::regclass::text as table_name, conname, pg_get_constraintdef(oid) as definition
     from pg_constraint where connamespace = 'public'::regnamespace order by 1, 2`,
  ),
  indexes: await db.admin(
    `select indexname, indexdef from pg_indexes where schemaname = 'public' order by 1`,
  ),
  access: await db.admin(
    `select relname, relrowsecurity, relacl::text from pg_class
     where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`,
  ),
  policies: await db.admin(
    `select * from pg_policies where schemaname = 'public' order by tablename, policyname`,
  ),
  triggers: await db.admin(
    `select tgname, pg_get_triggerdef(oid) as definition from pg_trigger
     where not tgisinternal order by 1`,
  ),
  columns: await db.admin(
    `select table_name, column_name, ordinal_position, is_nullable
     from information_schema.columns where table_schema = 'public' order by 1, 3`,
  ),
})

beforeAll(async () => {
  db = await createDatabase()
  await db.migrate({ before: '20261214100300_department_uuid.sql' })

  const emma = await db.signUp({ full_name: 'Emma' })
  const colin = await db.signUp({ full_name: 'Colin' })
  await db.signUp({ full_name: 'No department' })
  for (const [user, department, title] of [
    [emma, 'Finance', 'A'],
    [colin, 'IT', 'B'],
  ]) {
    await db.admin(
      `update profiles set department_id = (select id from departments where name = $2)
       where id = $1`,
      [user, department],
    )
    // In a different department than the author's.
    await db.admin(
      `insert into use_cases (user_id, title, problem, ai_tool, department_id,
         hours_saved_per_week, status, manager_comment, created_at, updated_at)
       select $1, $2, 'Slow', 'Claude', id, 2.5, 'In use', 'Great', '2026-01-01', '2026-01-02'
       from departments where name = 'Marketing'`,
      [user, title],
    )
  }

  before = await readState()
  // Only this migration, so that later ones do not count as changes.
  await db.migrate({ before: '20261215100000_use_case_screenshots.sql' })
  after = await readState()
}, 60_000)

afterAll(() => db?.close())

it('uses uuid for every department id', async () => {
  expect(
    await db.admin(
      `select table_name, column_name, data_type from information_schema.columns
       where table_schema = 'public'
         and (column_name = 'department_id' or (table_name = 'departments' and column_name = 'id'))
       order by table_name`,
    ),
  ).toEqual([
    { table_name: 'departments', column_name: 'id', data_type: 'uuid' },
    { table_name: 'profiles', column_name: 'department_id', data_type: 'uuid' },
    { table_name: 'use_cases', column_name: 'department_id', data_type: 'uuid' },
  ])
})

it('keeps the departments and every link to them', () => {
  expect(after.departments.map((row) => row.name)).toEqual([
    'Finance',
    'HR',
    'IT',
    'Marketing',
    'Sales',
  ])
  expect(after.profiles.map((row) => [row.full_name, row.department])).toEqual([
    ['Colin', 'IT'],
    ['Emma', 'Finance'],
    ['No department', null],
  ])
  expect(after.useCases.map((row) => row.department)).toEqual(['Marketing', 'Marketing'])
  expect(after.profiles).toEqual(before.profiles)
  expect(after.useCases).toEqual(before.useCases)
})

it.each(['constraints', 'indexes', 'access', 'policies', 'triggers', 'columns'] as const)(
  'keeps the %s',
  (part) => {
    expect(before[part].length).toBeGreaterThan(0)
    expect(after[part]).toEqual(before[part])
  },
)

it('generates the id of a new department', async () => {
  const [row] = await db.admin(`insert into departments (name) values ('Legal') returning id`)
  expect(row.id).toMatch(UUID)
})
