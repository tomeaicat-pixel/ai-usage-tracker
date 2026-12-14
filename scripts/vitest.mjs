// Starts Vitest from the real casing of the project path. On Windows, VS Code
// can open terminals in "d:\" instead of "D:\". Vitest then loads itself twice
// and fails with "failed to find the current suite".
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

process.chdir(realpathSync.native(process.cwd()))
await import(pathToFileURL(realpathSync.native('node_modules/vitest/vitest.mjs')).href)
