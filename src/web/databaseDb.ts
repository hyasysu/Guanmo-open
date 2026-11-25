import { UnsupportedCapabilityError } from './externalHttp'

const runtimeState = { status: 'error', error: 'Web 端不支持数据库能力' } as const

export function getDatabaseRuntimeState() { return runtimeState }
export function subscribeDatabaseRuntimeState(): () => void { return () => undefined }
export function isDatabaseReady(): false { return false }
export function getDatabase(): never { throw new UnsupportedCapabilityError('数据库相关能力') }
export async function waitForDatabaseReady(): Promise<never> { throw new UnsupportedCapabilityError('数据库相关能力') }
export async function initDatabase(): Promise<never> { throw new UnsupportedCapabilityError('数据库相关能力') }
