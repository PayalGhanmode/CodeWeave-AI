import { Command } from 'cmdk'
import { FolderGit2, Search, Workflow } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useRepositories, useWorkflows } from '@/hooks/use-workspace'
import { NAVIGATION } from '@/layouts/navigation'

const groupStyles = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted'

export function CommandMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const navigate = useNavigate()
  const { data: workflows = [] } = useWorkflows()
  const { data: repositories = [] } = useRepositories()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const item = (value: string, to: string, icon: ReactNode, label: string, note?: string) => (
    <Command.Item
      key={value}
      value={value}
      onSelect={() => {
        setIsOpen(false)
        void navigate(to)
      }}
      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm data-[selected=true]:bg-raised [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted"
    >
      {icon}
      <span className="grow truncate">{label}</span>
      {note && <span className="truncate text-xs text-muted">{note}</span>}
    </Command.Item>
  )

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger className="flex h-10 items-center gap-2.5 rounded-lg border border-line bg-surface px-3 text-sm text-muted transition-colors hover:border-line-strong/60 sm:w-full sm:max-w-sm">
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="max-sm:sr-only">Search anything</span>
        <kbd className="ml-auto font-sans text-xs max-sm:hidden">Ctrl K</kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Dialog.Content aria-describedby={undefined} className="fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-surface shadow-2xl shadow-black/60">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Command>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-4 text-muted" aria-hidden />
              <Command.Input placeholder="Search pages, workflows and repositories" className="h-13 w-full bg-transparent text-sm outline-none placeholder:text-muted" />
            </div>
            <Command.List className="max-h-[50vh] overflow-y-auto p-2">
              <Command.Empty className="p-6 text-center text-sm text-muted">Nothing matches that search.</Command.Empty>
              <Command.Group heading="Go to" className={groupStyles}>
                {NAVIGATION.map(({ to, label, icon: Icon }) => item(`page ${label}`, to, <Icon aria-hidden />, label))}
              </Command.Group>
              <Command.Group heading="Workflows" className={groupStyles}>
                {workflows.map(({ id, title, repositoryName }) => item(`${title} ${id}`, `/app/workflows/${id}`, <Workflow aria-hidden />, title, repositoryName))}
              </Command.Group>
              <Command.Group heading="Repositories" className={groupStyles}>
                {repositories.map(({ id, name, language }) => item(`repository ${name}`, `/app/repositories/${id}`, <FolderGit2 aria-hidden />, name, language))}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
