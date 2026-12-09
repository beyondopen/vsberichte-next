import { readFile } from 'fs/promises'
import path from 'path'

const COMPARISONS_DIR = path.join(process.env.DATA_DIR || '/data', 'comparisons')

export interface ComparedText {
  words: number
  /** The first words of the passage. */
  text: string
}

export interface ChangedPassage {
  /** First and last page in the earlier state and in the current document. */
  first_pages: [number, number]
  second_pages: [number, number]
  removed: ComparedText
  added: ComparedText
}

export interface Comparison {
  earlier_id: number
  current_id: number
  passage_words_removed: number
  passage_words_added: number
  small_edits: number
  blocks: ChangedPassage[]
}

/**
 * The stored comparison of an earlier state with its current document, written by
 * scripts/compare_states.py. Null when none exists for exactly these two documents.
 */
export async function getComparison(fileUrl: string, earlierId: number, currentId: number): Promise<Comparison | null> {
  const file = path.join(COMPARISONS_DIR, `${path.parse(fileUrl).name}.json`)
  let data: Comparison
  try {
    data = JSON.parse(await readFile(file, 'utf8'))
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
  return data.earlier_id === earlierId && data.current_id === currentId ? data : null
}
