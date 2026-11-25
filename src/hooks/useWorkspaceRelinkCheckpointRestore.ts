import { useEffect, useSyncExternalStore } from 'react'
import { isTauri } from '@/hooks/useTauri'
import { getDatabaseRuntimeState, subscribeDatabaseRuntimeState } from '@/services/database/db'

export function useWorkspaceRelinkCheckpointRestore() {
  const { status } = useSyncExternalStore(subscribeDatabaseRuntimeState, getDatabaseRuntimeState)
  useEffect(() => {
    if (!isTauri() || status !== 'ready') return
    void import('@/services/workspaceRelinkCheckpoint').then(({ restoreWorkspaceRelinkCheckpoints }) =>
      restoreWorkspaceRelinkCheckpoints(),
    ).catch((error: unknown) => console.warn('[Workspace] Could not restore relocation:', error))
  }, [status])
}
