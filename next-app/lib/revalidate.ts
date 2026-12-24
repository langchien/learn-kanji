import { revalidatePath } from 'next/cache'

function revalidateAll(paths: readonly string[]) {
  for (const path of paths) {
    revalidatePath(path)
  }
}

export function revalidateAfterImport() {
  revalidateAll([
    '/',
    '/learn',
    '/learn/print',
    '/review',
    '/quiz',
    '/flashcards',
    '/mistakes',
    '/import',
  ])
}

export function revalidateAfterLearnMutation() {
  revalidateAll(['/', '/learn', '/learn/print', '/review', '/quiz', '/flashcards', '/mistakes'])
}

export function revalidateAfterMistakeMutation() {
  revalidateAll(['/', '/mistakes', '/quiz'])
}

export function revalidateAfterFlashcardMutation() {
  revalidateAll(['/', '/flashcards'])
}
