import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('serves the app for every path on Netlify', () => {
  const rules = readFileSync('public/_redirects', 'utf8')
    .split('\n')
    .map((line) => line.trim().split(/\s+/).join(' '))
  expect(rules).toContain('/* /index.html 200')
})
