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
    { token: 'keyword', foreground: 'b29bfb' },
    { token: 'string', foreground: '8fd9b6' },
    { token: 'comment', foreground: '8d94b8' },
    { token: 'number', foreground: 'f0b84f' },
    { token: 'tag', foreground: '7db8ff' },
  ],
  colors: {
    'editor.background': '#0b0e20',
    'editor.foreground': '#dfe3f7',
    'editorLineNumber.foreground': '#6a7199',
    'editorGutter.background': '#0b0e20',
    'diffEditor.insertedTextBackground': '#3fd08f26',
    'diffEditor.insertedLineBackground': '#3fd08f17',
    'diffEditor.removedTextBackground': '#ff7b8726',
    'diffEditor.removedLineBackground': '#ff7b8717',
    'diffEditor.diagonalFill': '#242a4c80',
    'editor.selectionBackground': '#6d3fe866',
  },
})

loader.config({ monaco })
