import type { LessonFolderRecord } from '@/lib/lesson-folders/tree'

export type LearnTabKey = 'lesson' | 'radical' | 'topic'

export interface LearnLessonGroup {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  orderIndex: number
  folderId: string | null
  kanjiIds: string[]
  learnedCount: number
  totalCount: number
}

export interface LearnRadicalVariantInfo {
  id: string
  symbol: string
  nameVi: string
  meaningVi: string
}

export interface LearnRadicalGroup {
  id: string
  symbol: string
  nameVi: string
  meaningVi: string
  variants: LearnRadicalVariantInfo[]
  kanjiIds: string[]
  learnedCount: number
  totalCount: number
}

export interface LearnTopicGroup {
  id: string
  name: string
  kanjiIds: string[]
  learnedCount: number
  totalCount: number
}

export interface LearnKanjiRadicalItem {
  radicalId: string
  symbol: string
  nameVi: string
  meaningVi: string
  isPrimary: boolean
  variantOf: {
    id: string
    symbol: string
    nameVi: string
    meaningVi: string
  } | null
}

export interface LearnSimilarKanjiItem {
  character: string
  existsInDb: boolean
  id: string | null
  hanViet: string | null
  meaningVi: string | null
}

export interface LearnCompoundItem {
  id: string
  word: string
  hanViet: string
  meaningVi: string
  note: string | null
}

export interface LearnKanjiDetail {
  id: string
  character: string
  hanViet: string
  meaningVi: string
  mnemonic: string
  jlptLevel: string | null
  isLearned: boolean
  radicals: LearnKanjiRadicalItem[]
  topics: { id: string; name: string }[]
  lessons: {
    id: string
    code: string
    title: string
    jlptLevel: string | null
  }[]
  similarKanjis: LearnSimilarKanjiItem[]
  compounds: LearnCompoundItem[]
}

export interface LearnPageData {
  totalKanjis: number
  totalLearned: number
  lessons: LearnLessonGroup[]
  lessonFolders: LessonFolderRecord[]
  radicals: LearnRadicalGroup[]
  topics: LearnTopicGroup[]
  kanjisById: Record<string, LearnKanjiDetail>
}
