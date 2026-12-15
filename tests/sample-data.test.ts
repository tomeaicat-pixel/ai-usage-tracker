// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  countByStatus,
  hoursByDepartment,
  rankTools,
  totalInUseHours,
  type DashboardUseCase,
} from '../src/lib/dashboard'
import { AI_TOOLS, STATUSES, type AiTool, type Status } from '../src/lib/useCases'
import { createDatabase, type TestDatabase } from './helpers/database'

const SAMPLE_DATA = 'supabase/demo/sample-data.sql'
const REMOVE_SAMPLE_DATA = 'supabase/demo/remove-sample-data.sql'
const SAMPLE_USER = '00000000-0000-4000-8000-000000000001'
const SAMPLE_CASE = '00000000-0000-4000-9000-000000000001'
// "Reviewing scripts before they run": Idea, without a manager comment.
const UNCOMMENTED_SAMPLE_CASE = '00000000-0000-4000-9000-000000000012'

// The numbers README.md promises for the sample data alone.
const EXPECTED_DASHBOARD = {
  total: 19.25,
  statuses: [
    { status: 'Idea', count: 2 },
    { status: 'Testing', count: 3 },
    { status: 'In use', count: 6 },
    { status: 'Rejected', count: 2 },
  ],
  departments: [
    { name: 'Sales', hours: 5.5, count: 2 },
    { name: 'IT', hours: 5, count: 1 },
    { name: 'Finance', hours: 4.75, count: 2 },
    { name: 'Marketing', hours: 4, count: 1 },
    { name: 'HR', hours: 0, count: 0 },
  ],
  tools: [
    { tool: 'Claude', count: 4 },
    { tool: 'ChatGPT', count: 3 },
    { tool: 'Copilot', count: 3 },
    { tool: 'Gemini', count: 2 },
    { tool: 'Other', count: 1 },
  ],
}

// Text columns that Supabase Auth cannot read as null.
const AUTH_TEXT_COLUMNS = [
  'encrypted_password',
  'confirmation_token',
  'recovery_token',
  'email_change_token_new',
  'email_change',
  'email_change_token_current',
  'phone_change',
  'phone_change_token',
  'reauthentication_token',
]

let db: TestDatabase
let realUser: string

const snapshot = async () => ({
  users: await db.admin('select * from auth.users order by id'),
  profiles: await db.admin('select * from profiles order by id'),
  useCases: await db.admin('select * from use_cases order by id'),
  departments: await db.admin('select * from departments order by id'),
})

/** Everything that does not belong to the sample accounts. */
const realData = async () => ({
  users: await db.admin(`select * from auth.users where email not like '%@sample.example.com' order by id`),
  profiles: await db.admin('select * from profiles where id = $1', [realUser]),
  useCases: await db.admin('select * from use_cases where user_id = $1 order by id', [realUser]),
  departments: await db.admin('select * from departments order by id'),
})

const sampleCases = () =>
  db.admin(
    `select u.* from use_cases u
     join auth.users a on a.id = u.user_id
     where a.email like '%@sample.example.com' order by u.id`,
  )

beforeAll(async () => {
  db = await createDatabase()
  await db.migrate()
}, 60_000)

afterAll(() => db?.close())

beforeEach(async () => {
  await db.admin('delete from auth.users')
  realUser = await db.signUp({ full_name: 'Real Person' })
  const [sales] = await db.admin(`select id from departments where name = 'Sales'`)
  await db.admin(
    `insert into use_cases (user_id, title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment)
     values ($1, 'Real case', 'Real problem', 'Claude', $2, 7, 'In use', 'Real comment')`,
    [realUser, sales.id],
  )
})

describe('sample data script', () => {
  it('creates sample employees and varied use cases', async () => {
    await db.runFile(SAMPLE_DATA)

    const profiles = await db.admin(
      `select p.full_name, p.role, d.name as department from profiles p
       join departments d on d.id = p.department_id where p.id <> $1`,
      [realUser],
    )
    expect(profiles).toHaveLength(4)
    expect(profiles.every((profile) => profile.role === 'employee')).toBe(true)

    const cases = await sampleCases()
    expect(cases.length).toBeGreaterThanOrEqual(10)
    expect(new Set(cases.map((c) => c.department_id)).size).toBeGreaterThanOrEqual(3)
    expect(new Set(cases.map((c) => c.status))).toEqual(new Set(STATUSES))
    expect(new Set(cases.map((c) => c.ai_tool)).size).toBeGreaterThanOrEqual(3)
    expect(cases.every((c) => AI_TOOLS.includes(c.ai_tool as AiTool))).toBe(true)
    expect(cases.filter((c) => c.manager_comment).length).toBeGreaterThanOrEqual(3)
    expect(cases.some((c) => c.status === 'Rejected' && c.manager_comment)).toBe(true)
  })

  it('creates nothing twice and restores changed sample rows', async () => {
    await db.runFile(SAMPLE_DATA)
    const first = await snapshot()

    await db.admin(
      `update use_cases set status = 'Rejected', manager_comment = 'Changed', title = 'Changed'
       where id = $1`,
      [SAMPLE_CASE],
    )
    // A sample use case without a comment, reviewed during an end-to-end check.
    await db.admin(
      `update use_cases set status = 'In use', manager_comment = 'E2E test: approved.'
       where id = $1`,
      [UNCOMMENTED_SAMPLE_CASE],
    )
    await db.admin(`update profiles set role = 'manager', department_id = null where id = $1`, [
      SAMPLE_USER,
    ])
    await db.runFile(SAMPLE_DATA)
    const second = await snapshot()

    expect(
      await db.admin('select status, manager_comment from use_cases where id = $1', [
        UNCOMMENTED_SAMPLE_CASE,
      ]),
    ).toEqual([{ status: 'Idea', manager_comment: null }])

    expect(second.users.map((user) => user.id)).toEqual(first.users.map((user) => user.id))
    expect(second.profiles).toEqual(first.profiles)
    const withoutTimes = (rows: Record<string, unknown>[]) =>
      rows.map(({ created_at, updated_at, ...rest }) => rest)
    expect(withoutTimes(second.useCases)).toEqual(withoutTimes(first.useCases))
  })

  it('leaves real users, their use cases and the departments unchanged', async () => {
    const before = await realData()
    await db.runFile(SAMPLE_DATA)
    await db.runFile(SAMPLE_DATA)
    expect(await realData()).toEqual(before)
  })

  it('changes nothing when a department is missing', async () => {
    await db.admin(`delete from departments where name = 'HR'`)
    const before = await snapshot()

    await expect(db.runFile(SAMPLE_DATA)).rejects.toThrow(/Missing departments: HR/)
    expect(await snapshot()).toEqual(before)

    await db.admin(`insert into departments (name) values ('HR')`)
  })

  it('gives sample accounts empty strings, not null, and no phone or password', async () => {
    await db.runFile(SAMPLE_DATA)
    const users = await db.admin(
      `select * from auth.users where email like '%@sample.example.com'`,
    )
    expect(users).toHaveLength(4)
    for (const user of users) {
      for (const column of AUTH_TEXT_COLUMNS) expect(user[column], column).toBe('')
      expect(user.phone).toBeNull()
    }
  })

  it('removes a sample account with its profile and use cases when it is deleted', async () => {
    await db.runFile(SAMPLE_DATA)
    await db.admin('delete from auth.users where id = $1', [SAMPLE_USER])

    expect(await db.admin('select * from profiles where id = $1', [SAMPLE_USER])).toEqual([])
    expect(await db.admin('select * from use_cases where user_id = $1', [SAMPLE_USER])).toEqual([])
  })

  it('can be removed again, leaving real data as it was', async () => {
    const before = await snapshot()
    await db.runFile(SAMPLE_DATA)
    await db.runFile(REMOVE_SAMPLE_DATA)
    expect(await snapshot()).toEqual(before)
  })

  it('gives the dashboard numbers documented in README.md', async () => {
    await db.admin('delete from use_cases where user_id = $1', [realUser])
    await db.runFile(SAMPLE_DATA)

    const useCases: DashboardUseCase[] = (
      await db.admin('select status, ai_tool, department_id, hours_saved_per_week from use_cases')
    ).map((row) => ({
      status: row.status as Status,
      ai_tool: row.ai_tool as AiTool,
      department_id: String(row.department_id),
      hours_saved_per_week: Number(row.hours_saved_per_week),
    }))
    const departments = (await db.admin('select id, name from departments')).map((row) => ({
      id: String(row.id),
      name: String(row.name),
    }))

    expect({
      total: totalInUseHours(useCases),
      statuses: countByStatus(useCases),
      departments: hoursByDepartment(useCases, departments),
      tools: rankTools(useCases),
    }).toEqual(EXPECTED_DASHBOARD)
  })
})
