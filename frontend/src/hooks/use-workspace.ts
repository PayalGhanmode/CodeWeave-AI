import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import * as workspace from '@/services/workspace'

/** All product data shares this prefix, so one live update can refresh it. */
const key = (...parts: string[]) => ['workspace', ...parts]

export const useRepositories = () => useQuery({ queryKey: key('repositories'), queryFn: workspace.listRepositories })
export const useAvailableRepositories = () => useQuery({ queryKey: key('available'), queryFn: workspace.listAvailableRepositories })
export const useWorkflows = () => useQuery({ queryKey: key('workflows'), queryFn: workspace.listWorkflows })
export const useWorkflow = (id: string) => useQuery({ queryKey: key('workflow', id), queryFn: () => workspace.getWorkflow(id), retry: false })
export const usePullRequests = () => useQuery({ queryKey: key('pull-requests'), queryFn: workspace.listPullRequests })
export const useUsage = () => useQuery({ queryKey: key('usage'), queryFn: workspace.getUsage })
export const useMcpServers = () => useQuery({ queryKey: key('servers'), queryFn: workspace.listMcpServers })
export const useAgents = () => useQuery({ queryKey: key('agents'), queryFn: workspace.listAgents })
export const useLlmConfig = () => useQuery({ queryKey: key('llm'), queryFn: workspace.getLlmConfig })
export const useNotifications = () => useQuery({ queryKey: key('notifications'), queryFn: workspace.listNotifications })

/** Keeps every open screen current while the app is open. */
export function useLiveUpdates() {
  const queryClient = useQueryClient()
  useEffect(
    () =>
      workspace.subscribeToUpdates((event) => {
        if (event.type === 'changed') void queryClient.invalidateQueries({ queryKey: key() })
        else {
          void queryClient.invalidateQueries({ queryKey: key('workflow', event.id) })
          void queryClient.invalidateQueries({ queryKey: key('workflows') })
        }
      }),
    [queryClient],
  )
}

/** Runs a change, then reports the outcome. */
export function useAction<Input, Output>(action: (input: Input) => Promise<Output>, success?: string) {
  return useMutation({
    mutationFn: async (input: Input) => action(input),
    onSuccess: () => {
      if (success) toast.success(success)
    },
    onError: (error) => toast.error(error.message),
  })
}
