// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { MAX_SCREENSHOT_BYTES, SCREENSHOT_BUCKET, SCREENSHOT_TYPES } from '../src/lib/screenshots'
import { createDatabase, type Query, type TestDatabase } from './helpers/database'

const FORBIDDEN = /permission denied|row-level security|violates check constraint|Managers can change only/

let db: TestDatabase
let employee: string
let colleague: string
let manager: string
let ownCase: string
let sales: string

const upload = (query: Query, name: string) =>
  query(`insert into storage.objects (bucket_id, name) values ($1, $2) returning name`, [
    SCREENSHOT_BUCKET,
    name,
  ])
const read = (query: Query, name: string) =>
  query('select name from storage.objects where bucket_id = $1 and name = $2', [
    SCREENSHOT_BUCKET,
    name,
  ])
const remove = (query: Query, name: string) =>
  query('delete from storage.objects where bucket_id = $1 and name = $2 returning name', [
    SCREENSHOT_BUCKET,
    name,
  ])
const files = async () =>
  (await db.admin('select name from storage.objects order by name')).map((row) => row.name)
const snapshot = async () => [
  await files(),
  await db.admin('select id, screenshot_path from use_cases order by id'),
]

/** The attempt must fail with an access error and leave all data as it was. */
const expectForbidden = async (attempt: () => Promise<unknown>) => {
  const before = await snapshot()
  await expect(attempt()).rejects.toThrow(FORBIDDEN)
  expect(await snapshot()).toEqual(before)
}

/** The file is out of reach: no error, but nothing is returned or changed. */
const expectNoEffect = async (attempt: () => Promise<unknown>) => {
  const before = await snapshot()
  expect(await attempt()).toEqual([])
  expect(await snapshot()).toEqual(before)
}

beforeAll(async () => {
  db = await createDatabase()
  await db.migrate()
  sales = String((await db.admin(`select id from departments where name = 'Sales'`))[0].id)
}, 60_000)

afterAll(() => db?.close())

beforeEach(async () => {
  await db.admin('delete from storage.objects')
  await db.admin('delete from auth.users')
  employee = await db.signUp({ full_name: 'Emma' })
  colleague = await db.signUp({ full_name: 'Colin' })
  manager = await db.signUp({ full_name: 'Mona' })
  await db.admin(`update profiles set role = 'manager' where id = $1`, [manager])
  const [row] = await db.admin(
    `insert into use_cases (user_id, title, problem, ai_tool, department_id, hours_saved_per_week)
     values ($1, 'Own', 'Slow', 'Claude', $2, 2) returning id`,
    [employee, sales],
  )
  ownCase = String(row.id)
})

describe('the bucket', () => {
  it('is private, with the limits the app checks', async () => {
    expect(
      await db.admin(
        'select public, file_size_limit, allowed_mime_types from storage.buckets where id = $1',
        [SCREENSHOT_BUCKET],
      ),
    ).toEqual([
      {
        public: false,
        file_size_limit: MAX_SCREENSHOT_BYTES,
        allowed_mime_types: [...SCREENSHOT_TYPES],
      },
    ])
  })
})

describe('authors', () => {
  it('upload, read, attach and delete screenshots in their own folder', async () => {
    const name = `${employee}/shot.png`
    expect(await upload(db.as(employee), name)).toEqual([{ name }])
    expect(await read(db.as(employee), name)).toEqual([{ name }])
    await db.as(employee)('update use_cases set screenshot_path = $1 where id = $2', [
      name,
      ownCase,
    ])
    expect((await db.admin('select screenshot_path from use_cases'))[0].screenshot_path).toBe(name)
    expect(await remove(db.as(employee), name)).toEqual([{ name }])
  })

  it('cannot upload into the folder of someone else', async () => {
    await expectForbidden(() => upload(db.as(employee), `${colleague}/shot.png`))
  })

  it('cannot attach a file from the folder of someone else', async () => {
    await expectForbidden(() =>
      db.as(employee)('update use_cases set screenshot_path = $1 where id = $2', [
        `${colleague}/shot.png`,
        ownCase,
      ]),
    )
  })
})

describe('other employees', () => {
  it('cannot read or delete the screenshot of someone else, even an attached one', async () => {
    const name = `${employee}/shot.png`
    await upload(db.as(employee), name)
    await db.admin('update use_cases set screenshot_path = $1 where id = $2', [name, ownCase])

    await expectNoEffect(() => read(db.as(colleague), name))
    await expectNoEffect(() => remove(db.as(colleague), name))
  })
})

describe('managers', () => {
  it('read attached screenshots, but not unattached ones', async () => {
    const attached = `${employee}/attached.png`
    const loose = `${employee}/loose.png`
    await upload(db.as(employee), attached)
    await upload(db.as(employee), loose)
    await db.admin('update use_cases set screenshot_path = $1 where id = $2', [attached, ownCase])

    expect(await read(db.as(manager), attached)).toEqual([{ name: attached }])
    await expectNoEffect(() => read(db.as(manager), loose))
  })

  it('cannot delete the screenshot of someone else or change it on their use case', async () => {
    const name = `${employee}/shot.png`
    await upload(db.as(employee), name)
    await db.admin('update use_cases set screenshot_path = $1 where id = $2', [name, ownCase])

    await expectNoEffect(() => remove(db.as(manager), name))
    await expectForbidden(() =>
      db.as(manager)('update use_cases set screenshot_path = null where id = $1', [ownCase]),
    )
  })
})

describe('logged-out visitors', () => {
  it('can do nothing with screenshots', async () => {
    const name = `${employee}/shot.png`
    await upload(db.as(employee), name)
    await db.admin('update use_cases set screenshot_path = $1 where id = $2', [name, ownCase])

    await expectNoEffect(() => read(db.visitor, name))
    await expectNoEffect(() => remove(db.visitor, name))
    await expectForbidden(() => upload(db.visitor, `${employee}/other.png`))
  })
})
