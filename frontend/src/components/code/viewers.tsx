import { DiffEditor, Editor, type DiffOnMount } from '@monaco-editor/react'
import '@/components/code/monaco'

const options = {
  readOnly: true,
  domReadOnly: true,
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  fontFamily: "'Geist Mono Variable', monospace",
  fontSize: 13,
  lineHeight: 21,
  padding: { top: 12, bottom: 12 },
  // Lets the page keep scrolling when the pointer is over the code.
  scrollbar: { alwaysConsumeMouseWheel: false },
  // Tab moves to the next control instead of being trapped in the editor.
  tabFocusMode: true,
}
const loading = <p className="text-sm text-muted">Loading code</p>

/** Frees the two documents after the editor has let go of them. The wrapper does it too early, which throws. */
const releaseModels: DiffOnMount = (editor) => {
  const models = editor.getModel()
  editor.onDidDispose(() =>
    setTimeout(() => {
      models?.original.dispose()
      models?.modified.dispose()
    }),
  )
}

export interface DiffViewerProps {
  path: string
  language: string
  before: string
  after: string
  isSideBySide: boolean
}

export function DiffViewer({ path, language, before, after, isSideBySide }: DiffViewerProps) {
  return (
    <DiffEditor
      key={path}
      height="100%"
      language={language}
      original={before}
      modified={after}
      theme="codeweave"
      loading={loading}
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={releaseModels}
      options={{
        ...options,
        renderSideBySide: isSideBySide,
        // Phones are too narrow for two columns of code.
        useInlineViewWhenSpaceIsLimited: true,
        renderSideBySideInlineBreakpoint: 600,
        renderIndicators: false,
        renderMarginRevertIcon: false,
        renderGutterMenu: false,
        wordWrap: 'off',
        renderOverviewRuler: false,
        originalAriaLabel: `${path}, before`,
        modifiedAriaLabel: `${path}, after`,
      }}
    />
  )
}

export function CodeViewer({ path, language, content }: { path: string; language: string; content: string }) {
  return <Editor height="100%" path={path} language={language} value={content} theme="codeweave" loading={loading} options={{ ...options, ariaLabel: path }} />
}
