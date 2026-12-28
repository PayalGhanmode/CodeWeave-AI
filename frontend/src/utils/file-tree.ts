export interface TreeNode {
  name: string
  path: string
  /** Missing for files. */
  children?: TreeNode[]
}

/** Turns a flat list of paths into folders and files, folders first. */
export function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', children: [] }
  const folders = new Map([['', root]])

  function folder(path: string): TreeNode {
    const known = folders.get(path)
    if (known) return known
    const cut = path.lastIndexOf('/')
    const node: TreeNode = { name: path.slice(cut + 1), path, children: [] }
    folders.set(path, node)
    folder(path.slice(0, Math.max(0, cut))).children?.push(node)
    return node
  }

  for (const path of paths) {
    const cut = path.lastIndexOf('/')
    folder(path.slice(0, Math.max(0, cut))).children?.push({ name: path.slice(cut + 1), path })
  }
  for (const { children } of folders.values()) children?.sort((a, b) => Number(!a.children) - Number(!b.children) || a.name.localeCompare(b.name))
  return root.children ?? []
}

const LANGUAGES: Record<string, string> = {
  py: 'python', ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript', json: 'json', md: 'markdown', html: 'html', css: 'css', scss: 'scss', less: 'less',
  yml: 'yaml', yaml: 'yaml', sh: 'shell', go: 'go', rs: 'rust', java: 'java', rb: 'ruby', php: 'php', sql: 'sql', c: 'c', h: 'c', cpp: 'cpp', cs: 'csharp', kt: 'kotlin', swift: 'swift', xml: 'xml', svg: 'xml', toml: 'ini', ini: 'ini', cfg: 'ini',
}

/** The code viewer's name for a file's language. */
export const languageOf = (path: string) => (/(^|\/)dockerfile/i.test(path) ? 'dockerfile' : (LANGUAGES[path.split('.').at(-1)?.toLowerCase() ?? ''] ?? 'plaintext'))
