import { cache } from 'react'

import { prisma } from '@/lib/prisma'

import type { LessonFolderRecord } from './tree'

export const getLessonFolders = cache(async function getLessonFolders(): Promise<
  LessonFolderRecord[]
> {
  return prisma.lessonFolder.findMany({
    orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      parentId: true,
      orderIndex: true,
    },
  })
})
