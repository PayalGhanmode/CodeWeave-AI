import { ChevronRight, File, Folder, FolderOpen, Star } from 'lucide-react'
import { useState } from 'react'
import { LazyCodeViewer } from '@/components/code/lazy'
import { inputStyles } from '@/components/ui/field'
import { QueryView } from '@/components/ui/states'
import { useNow } from '@/hooks/use-now'
import { useFile, useFiles } from '@/hooks/use-workspace'
import type { Commit, GitHubRepository, Repository } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { buildTree, languageOf, type TreeNode } from '@/utils/file-tree'
import { formatAgo, formatCompact } from '@/utils/format'

/** The colors GitHub uses, for the languages people meet most. */
const LANGUAGE_COLORS: Record<string, string> = {
  Python: '#3572A5', TypeScript: '#3178c6', JavaScript: '#f1e05a', HTML: '#e34c26', CSS: '#663399', Java: '#b07219', Go: '#00ADD8', Rust: '#dea584', Ruby: '#701516', PHP: '#4F5D95', C: '#8a8a8a', 'C++': '#f34b7d', 'C#': '#178600', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB', Shell: '#89e051', Vue: '#41b883', 'Jupyter Notebook': '#DA5B0B',
}

export function Avatar({ url, className = 'size-8 rounded-lg' }: { url: string; className?: string }) {
  if (!url) return <span aria-hidden className={cn('shrink-0 bg-raised', className)} />
  return <img src={url} alt="" loading="lazy" className={cn('shrink-0 bg-raised', className)} />
}

export function RepositoryFacts({ repository }: { repository: GitHubRepository }) {
  const now = useNow()
  const { language, stars, pushedAt } = repository
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      {language && (
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-full bg-line-strong" style={{ background: LANGUAGE_COLORS[language] }} />
          {language}
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <Star className="size-3.5" aria-hidden />
        {formatCompact(stars)}
        <span className="sr-only"> stars</span>
      </span>
      {pushedAt && <span>Updated {formatAgo(pushedAt, now)}</span>}
    </span>
  )
}

export function CommitList({ commits }: { commits: Commit[] }) {
  const now = useNow()
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {commits.map(({ sha, message, author, avatarUrl, at, url }) => (
        <li key={sha}>
          <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3.5 px-4 py-3 text-sm transition-colors hover:bg-raised/60">
            <Avatar url={avatarUrl} className="size-7 rounded-full" />
            <span className="min-w-0 grow">
              <span className="block truncate font-medium">{message}</span>
              <span className="block truncate text-xs text-muted">
                {author}, {formatAgo(at, now)}
              </span>
            </span>
            <span className="font-mono text-xs text-muted max-sm:hidden">{sha.slice(0, 7)}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export function FileExplorer({ repository }: { repository: Repository }) {
  return <QueryView query={useFiles(repository.id)}>{({ files, isTruncated }) => <FileBrowser repository={repository} files={files} isTruncated={isTruncated} />}</QueryView>
}

const MAX_MATCHES = 200

function FileBrowser({ repository, files, isTruncated }: { repository: Repository; files: string[]; isTruncated: boolean }) {
  const [path, setPath] = useState(() => files.find((file) => /^readme(\.\w+)?$/i.test(file)) ?? files[0])
  const [filter, setFilter] = useState('')
  const [tree] = useState(() => buildTree(files))
  const term = filter.trim().toLowerCase()
  const matches = term ? files.filter((file) => file.toLowerCase().includes(term)).slice(0, MAX_MATCHES) : null

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface lg:grid lg:h-[38rem] lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col border-line max-lg:h-72 max-lg:border-b lg:border-r">
        <div className="p-2">
          <input type="search" aria-label="Filter files" placeholder="Filter files" value={filter} onChange={(event) => setFilter(event.target.value)} className={inputStyles} />
        </div>
        <div className="min-h-0 grow overflow-y-auto px-2 pb-2">
          {matches ? (
            <ul>
              {matches.map((file) => (
                <li key={file}>
                  <FileButton label={file} isActive={file === path} depth={0} onSelect={() => setPath(file)} />
                </li>
              ))}
              {matches.length === 0 && <li className="px-2 py-3 text-sm text-muted">No file matches.</li>}
            </ul>
          ) : (
            <Tree nodes={tree} depth={0} selected={path} onSelect={setPath} />
          )}
          {isTruncated && <p className="px-2 py-3 text-xs text-muted">This repository is very large, so only the first {files.length.toLocaleString('en')} files are listed.</p>}
        </div>
      </div>
      <div className="min-w-0 lg:flex lg:min-h-0 lg:flex-col">
        <h2 className="border-b border-line px-4 py-3 font-mono text-xs [overflow-wrap:anywhere]">{path}</h2>
        <div className="h-[28rem] lg:h-auto lg:min-h-0 lg:grow">
          <QueryView query={useFile(repository.id, path)}>
            {(file) => (file.content === null ? <p className="grid h-full place-content-center px-6 text-center text-sm text-muted">This file is too large or is not text.</p> : <LazyCodeViewer path={file.path} language={languageOf(file.path)} content={file.content} />)}
          </QueryView>
        </div>
      </div>
    </div>
  )
}

interface TreeProps {
  nodes: TreeNode[]
  depth: number
  selected: string | undefined
  onSelect: (path: string) => void
}

function Tree({ nodes, ...props }: TreeProps) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.path}>
          {node.children ? (
            <FolderNode node={node} nodes={node.children} {...props} />
          ) : (
            <FileButton label={node.name} isActive={node.path === props.selected} depth={props.depth} onSelect={() => props.onSelect(node.path)} />
          )}
        </li>
      ))}
    </ul>
  )
}

const rowStyles = 'flex h-8 w-full items-center gap-2 rounded-md pr-2 text-left text-sm transition-colors max-lg:h-10'
const indent = (depth: number) => ({ paddingLeft: `${0.5 + depth * 0.9}rem` })

function FolderNode({ node, nodes, depth, ...props }: TreeProps & { node: TreeNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const Icon = isOpen ? FolderOpen : Folder
  return (
    <>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} style={indent(depth)} className={cn(rowStyles, 'text-muted hover:bg-raised/60 hover:text-ink')}>
        <ChevronRight className={cn('size-3.5 shrink-0 transition-transform', isOpen && 'rotate-90')} aria-hidden />
        <Icon className="size-4 shrink-0 text-thread" aria-hidden />
        <span className="truncate">{node.name}</span>
      </button>
      {isOpen && <Tree nodes={nodes} depth={depth + 1} {...props} />}
    </>
  )
}

function FileButton({ label, isActive, depth, onSelect }: { label: string; isActive: boolean; depth: number; onSelect: () => void }) {
  return (
    <button type="button" aria-pressed={isActive} title={label} onClick={onSelect} style={indent(depth)} className={cn(rowStyles, isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink')}>
      <File className="ml-5 size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
    </button>
  )
}
