/** Loads only the editor core and the languages we show, from our own files rather than a CDN. */
import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import 'monaco-editor/languages/definitions/markdown/register.js'
import 'monaco-editor/languages/definitions/python/register.js'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }

monaco.editor.defineTheme('codeweave', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: 'ada0ff' },
    { token: 'string', foreground: '8fd9b6' },
    { token: 'comment', foreground: '8f8f9c' },
    { token: 'number', foreground: 'f0b84f' },
    { token: 'tag', foreground: '7db8ff' },
  ],
  colors: {
    'editor.background': '#100f1a',
    'editor.foreground': '#e6e6ec',
    'editorLineNumber.foreground': '#77748f',
    'editorGutter.background': '#100f1a',
    'diffEditor.insertedTextBackground': '#3fd08f26',
    'diffEditor.insertedLineBackground': '#3fd08f17',
    'diffEditor.removedTextBackground': '#ff7b8726',
    'diffEditor.removedLineBackground': '#ff7b8717',
    'diffEditor.diagonalFill': '#26262d80',
    'editor.selectionBackground': '#6d3fe866',
  },
})

loader.config({ monaco })
