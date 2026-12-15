// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AI_TOOLS, STATUSES } from '../src/lib/useCases'
import { createDatabase, type Query, type TestDatabase } from './helpers/database'

const FORBIDDEN = /permission denied|row-level security|Only managers|Managers can change only|cannot be changed/
const TABLES = ['departments', 'profiles', 'use_cases']

let db: TestDatabase
let existingUser: string
let employee: string
let colleague: string
let manager: string
let ownCase: string
let colleagueCase: string
let managerCase: string
let sales: string
let marketing: string

const addCase = async (userId: string, title: string) => {
  const [row] = await db.admin(
    `insert into use_cases (user_id, title, problem, ai_tool, department_id, hours_saved_per_week)
     values ($1, $2, 'Slow', 'Claude', $3, 2) returning id`,
    [userId, title, sales],
  )
  return String(row.id)
}

const getCase = async (id: string) =>
  (await db.admin('select * from use_cases where id = $1', [id]))[0]

const createAs = (query: Query, userId: string, extra: Record<string, unknown> = {}) => {
  const values: Record<string, unknown> = {
    user_id: userId,
    title: 'New',
    problem: 'Slow',
    ai_tool: 'Claude',
    department_id: sales,
    hours_saved_per_week: 1.5,
    ...extra,
  }
  const columns = Object.keys(values)
  return query(
    `insert into use_cases (${columns.join(', ')})
     values (${columns.map((_, i) => `$${i + 1}`).join(', ')}) returning *`,
    Object.values(values),
  )
}

const snapshot = async () => {
  const data = []
  for (const table of TABLES) data.push(await db.admin(`select * from ${table} order by id`))
  return data
}

/** The attempt must fail with an access error and leave all data as it was. */
const expectForbidden = async (attempt: () => Promise<unknown>) => {
  const before = await snapshot()
  await expect(attempt()).rejects.toThrow(FORBIDDEN)
  expect(await snapshot()).toEqual(before)
}

/** The row is out of reach: no error, but nothing is returned or changed. */
const expectNoEffect = async (attempt: () => Promise<unknown>) => {
  const before = await snapshot()
  expect(await attempt()).toEqual([])
  expect(await snapshot()).toEqual(before)
}

beforeAll(async () => {
  db = await createDatabase()
  existingUser = await db.signUp({ full_name: 'Early Bird', role: 'manager' })
  await db.migrate()
  const departmentId = async (name: string) =>
    String((await db.admin('select id from departments where name = $1', [name]))[0].id)
  sales = await departmentId('Sales')
  marketing = await departmentId('Marketing')
}, 60_000)

afterAll(() => db?.close())

beforeEach(async () => {
  await db.admin('delete from auth.users where id <> $1', [existingUser])
  employee = await db.signUp({ full_name: 'Emma' })
  colleague = await db.signUp({ full_name: 'Colin' })
  manager = await db.signUp({ full_name: 'Mona' })
  await db.admin(`update profiles set role = 'manager' where id = $1`, [manager])
  ownCase = await addCase(employee, 'Own')
  colleagueCase = await addCase(colleague, 'Colleague')
  managerCase = await addCase(manager, 'Manager')
})

describe('migrations', () => {
  it('create the five departments', async () => {
    const rows = await db.admin('select name from departments order by name')
    expect(rows.map((row) => row.name)).toEqual(['Finance', 'HR', 'IT', 'Marketing', 'Sales'])
  })

  it('turn on row level security for every table', async () => {
    const rows = await db.admin(
      `select relname, relrowsecurity from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname`,
    )
    expect(rows).toEqual(TABLES.map((relname) => ({ relname, relrowsecurity: true })))
  })

  it('create an employee profile for users who already existed', async () => {
    expect(
      await db.admin('select full_name, role from profiles where id = $1', [existingUser]),
    ).toEqual([{ full_name: 'Early Bird', role: 'employee' }])
  })
})

describe('sign-up', () => {
  it.each([
    ['a manager role', { full_name: ' Max ', role: 'manager' }, 'Max'],
    ['a blank name', { full_name: '  ' }, null],
    ['no details', null, null],
  ])('creates an employee when the request has %s', async (_, metadata, fullName) => {
    const id = await db.signUp(metadata)
    expect(await db.admin('select full_name, role from profiles where id = $1', [id])).toEqual([
      { full_name: fullName, role: 'employee' },
    ])
  })
})

describe('use case values', () => {
  it.each([
    ['title', null],
    ['title', ' \n\t'],
    ['problem', null],
    ['problem', '  '],
    ['ai_tool', null],
    ['ai_tool', 'claude'],
    ['department_id', null],
    ['department_id', '00000000-0000-4000-8000-000000000000'],
    ['hours_saved_per_week', null],
    ['hours_saved_per_week', -1],
    ['hours_saved_per_week', 'NaN'],
    ['hours_saved_per_week', 'Infinity'],
    ['status', null],
    ['status', 'Done'],
  ])('rejects %s = %j', async (column, value) => {
    // Dashboard-level access, so that only the table's own rules can reject it.
    await expect(createAs(db.admin, employee, { [column]: value })).rejects.toThrow(/violates/)
  })

  it.each([
    ...AI_TOOLS.map((value) => ['ai_tool', value]),
    ...STATUSES.map((value) => ['status', value]),
  ])('accepts %s = %j, which the app offers', async (column, value) => {
    const [row] = await createAs(db.admin, employee, { [column]: value })
    expect(row[column]).toBe(value)
  })

  it('accepts zero hours', async () => {
    const [row] = await createAs(db.as(employee), employee, { hours_saved_per_week: 0 })
    expect(Number(row.hours_saved_per_week)).toBe(0)
  })
})

describe('logged-out visitors', () => {
  it.each([
    ['departments', 'name'],
    ['profiles', 'role'],
    ['use_cases', 'status'],
  ])('cannot read or change %s', async (table, column) => {
    await expectForbidden(() => db.visitor(`select * from ${table}`))
    await expectForbidden(() => db.visitor(`insert into ${table} default values`))
    await expectForbidden(() => db.visitor(`update ${table} set ${column} = 'X'`))
    await expectForbidden(() => db.visitor(`delete from ${table}`))
    await expectForbidden(() => db.visitor(`truncate ${table} cascade`))
  })
})

describe('employees', () => {
  it('create, read, edit and delete their own use cases', async () => {
    const query = db.as(employee)
    const [created] = await createAs(query, employee, { status: 'Idea' })
    expect(created).toMatchObject({ status: 'Idea', manager_comment: null })

    await query(
      `update use_cases set title = 'Edited', problem = 'P', ai_tool = 'Other',
       department_id = $2, hours_saved_per_week = 3 where id = $1`,
      [created.id, marketing],
    )
    expect(await getCase(String(created.id))).toMatchObject({
      title: 'Edited',
      ai_tool: 'Other',
      department_id: marketing,
    })

    await query('delete from use_cases where id = $1', [created.id])
    expect((await query('select id from use_cases')).map((row) => row.id)).toEqual([ownCase])
  })

  it('cannot read, edit or delete the use cases of others', async () => {
    const query = db.as(employee)
    await expectNoEffect(() => query('select * from use_cases where id = $1', [colleagueCase]))
    await expectNoEffect(() =>
      query(`update use_cases set title = 'X' where id = $1 returning id`, [colleagueCase]),
    )
    await expectNoEffect(() =>
      query('delete from use_cases where id = $1 returning id', [colleagueCase]),
    )
  })

  it('cannot create a use case for someone else or give theirs away', async () => {
    await expectForbidden(() => createAs(db.as(employee), colleague))
    await expectForbidden(() =>
      db.as(employee)('update use_cases set user_id = $1 where id = $2', [colleague, ownCase]),
    )
  })

  it.each([{ status: 'In use' }, { manager_comment: 'Great' }])(
    'cannot create a use case with %j',
    async (extra) => {
      await expectForbidden(() => createAs(db.as(employee), employee, extra))
    },
  )

  it.each([`status = 'In use'`, `manager_comment = 'Great'`, `title = 'X', status = 'Testing'`])(
    'cannot edit their own use case with %s',
    async (change) => {
      await expectForbidden(() =>
        db.as(employee)(`update use_cases set ${change} where id = $1`, [ownCase]),
      )
    },
  )

  it('keep the review when they edit a reviewed use case, and cannot clear it', async () => {
    const review = { status: 'In use', manager_comment: 'Great' }
    await db.admin(
      `update use_cases set status = 'In use', manager_comment = 'Great' where id = $1`,
      [ownCase],
    )
    await db.as(employee)(`update use_cases set title = 'Edited' where id = $1`, [ownCase])
    expect(await getCase(ownCase)).toMatchObject({ title: 'Edited', ...review })
    await expectForbidden(() =>
      db.as(employee)('update use_cases set manager_comment = null where id = $1', [ownCase]),
    )
  })

  it('read only their own profile', async () => {
    expect(await db.as(employee)('select full_name from profiles')).toEqual([{ full_name: 'Emma' }])
  })
})

describe('managers', () => {
  it('read all use cases with their authors', async () => {
    const rows = await db.as(manager)(
      `select full_name, title from use_cases join profiles on profiles.id = user_id order by title`,
    )
    expect(rows).toEqual([
      { full_name: 'Colin', title: 'Colleague' },
      { full_name: 'Mona', title: 'Manager' },
      { full_name: 'Emma', title: 'Own' },
    ])
  })

  it('change status and comment on the use cases of others', async () => {
    await db.as(manager)(
      `update use_cases set status = 'In use', manager_comment = 'Great' where id = $1`,
      [ownCase],
    )
    expect(await getCase(ownCase)).toMatchObject({ status: 'In use', manager_comment: 'Great' })
  })

  it('clear a comment on the use cases of others, and the author reads the review', async () => {
    const review = { status: 'Rejected', manager_comment: 'Too costly' }
    await db.as(manager)(
      `update use_cases set status = $2, manager_comment = $3 where id = $1`,
      [ownCase, review.status, review.manager_comment],
    )
    expect(
      await db.as(employee)('select status, manager_comment from use_cases where id = $1', [
        ownCase,
      ]),
    ).toEqual([review])

    await db.as(manager)(
      `update use_cases set status = 'Idea', manager_comment = null where id = $1`,
      [ownCase],
    )
    expect(await getCase(ownCase)).toMatchObject({ status: 'Idea', manager_comment: null })
  })

  it.each([
    `title = 'X'`,
    `problem = 'X'`,
    `ai_tool = 'Other'`,
    `department_id = (select id from departments where name = 'Marketing')`,
    `hours_saved_per_week = 99`,
    `id = gen_random_uuid()`,
    `user_id = auth.uid()`,
    `status = 'In use', title = 'X'`,
  ])('cannot edit the use cases of others with %s', async (change) => {
    await expectForbidden(() =>
      db.as(manager)(`update use_cases set ${change} where id = $1`, [ownCase]),
    )
  })

  it('cannot delete the use cases of others or create use cases for them', async () => {
    await expectNoEffect(() =>
      db.as(manager)('delete from use_cases where id = $1 returning id', [ownCase]),
    )
    await expectForbidden(() => createAs(db.as(manager), employee))
  })

  it('manage their own use cases, including status and comment', async () => {
    const query = db.as(manager)
    const [created] = await createAs(query, manager, { status: 'Testing', manager_comment: 'Mine' })
    expect(created).toMatchObject({ status: 'Testing', manager_comment: 'Mine' })
    await query(`update use_cases set title = 'Edited', status = 'In use' where id = $1`, [
      managerCase,
    ])
    expect(await getCase(managerCase)).toMatchObject({ title: 'Edited', status: 'In use' })
    await query('delete from use_cases where id = $1', [managerCase])
    expect(await getCase(managerCase)).toBeUndefined()
  })
})

describe('profiles and departments through the API', () => {
  it.each(['employee', 'manager'])('are read-only for a %s', async (role) => {
    const id = role === 'manager' ? manager : employee
    const query = db.as(id)
    expect(await query('select * from departments')).toHaveLength(5)

    await expectForbidden(() => query(`update profiles set role = 'manager' where id = $1`, [id]))
    await expectForbidden(() =>
      query(`update profiles set role = 'manager' where id = $1`, [colleague]),
    )
    await expectForbidden(() => query(`update profiles set full_name = 'X' where id = $1`, [id]))
    await expectForbidden(() => query('insert into profiles (id) values (gen_random_uuid())'))
    await expectForbidden(() => query('delete from profiles where id = $1', [id]))

    await expectForbidden(() => query(`insert into departments (name) values ('Legal')`))
    await expectForbidden(() => query(`update departments set name = 'X' where name = 'Sales'`))
    await expectForbidden(() => query(`delete from departments where name = 'IT'`))
  })
})

describe('dashboard-level access', () => {
  it('changes a role, which takes effect on the next request', async () => {
    const query = db.as(employee)
    await db.admin(`update profiles set role = 'manager' where id = $1`, [employee])
    expect(await query('select id from use_cases')).toHaveLength(3)
    await db.admin(`update profiles set role = 'employee' where id = $1`, [employee])
    expect(await query('select id from use_cases')).toHaveLength(1)
  })

  it('sets status, comment and creation date on creation, and changes them later', async () => {
    const created_at = new Date('2026-01-01T00:00:00Z')
    const [row] = await createAs(db.admin, employee, {
      status: 'In use',
      manager_comment: 'Sample',
      created_at,
    })
    expect(row).toMatchObject({ status: 'In use', manager_comment: 'Sample', created_at })
    await db.admin(
      `update use_cases set status = 'Rejected', manager_comment = 'Changed' where id = $1`,
      [row.id],
    )
    expect(await getCase(String(row.id))).toMatchObject({
      status: 'Rejected',
      manager_comment: 'Changed',
    })
  })

  it('deletes the profile and use cases together with the account', async () => {
    await db.admin('delete from auth.users where id = $1', [employee])
    expect(await db.admin('select id from profiles where id = $1', [employee])).toEqual([])
    expect(await getCase(ownCase)).toBeUndefined()
  })

  it('cannot delete a department that is in use', async () => {
    const remove = (id: string) => db.admin('delete from departments where id = $1', [id])
    await expect(remove(sales)).rejects.toThrow(/foreign key/)
    await db.admin('update profiles set department_id = $1 where id = $2', [marketing, employee])
    await expect(remove(marketing)).rejects.toThrow(/foreign key/)
  })
})

describe('dates', () => {
  const old = '2001-01-01T00:00:00Z'

  it('ignore what the client sends, and refresh updated_at on every edit', async () => {
    const query = db.as(employee)
    const start = Date.now() - 60_000
    const [created] = await createAs(query, employee, { created_at: old, updated_at: old })
    expect(Number(created.created_at)).toBeGreaterThan(start)
    expect(Number(created.updated_at)).toBeGreaterThan(start)

    await query(
      `update use_cases set title = 'Edited', created_at = $1, updated_at = $1 where id = $2`,
      [old, created.id],
    )
    const edited = await getCase(String(created.id))
    expect(edited.title).toBe('Edited')
    expect(edited.created_at).toEqual(created.created_at)
    // Compared in the database, which is more precise than a JavaScript date.
    expect(
      await db.admin('select updated_at > created_at as refreshed from use_cases where id = $1', [
        created.id,
      ]),
    ).toEqual([{ refreshed: true }])
  })
})
