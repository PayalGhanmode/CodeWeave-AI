/** Colors that give agents and sections an identity. Status keeps its own colors: passed, waiting and failed. */
export const TONES = {
  orange: '#ff9d5c',
  cyan: '#45cdf2',
  blue: '#6ea3ff',
  violet: '#a987ff',
  green: '#46dc9c',
  pink: '#ff83ba',
  coral: '#ff8073',
  teal: '#35d8c4',
  gold: '#ffcb52',
  indigo: '#8f97ff',
} as const
export type Tone = (typeof TONES)[keyof typeof TONES]
