export const PRIORITY = [
  '박이진',
  '김가영',
  '김민우',
  '서보형',
  '안수정',
]

export const ORGANIZATION = {
  name: 'LOG_ON',
  president: '박이진',
  vicePresident: '김가영',

  memberOrder: [
    ...PRIORITY,
    '김민성',
    '김세은',
    '백승헌',
    '변성하',
    '송해림',
    '안도현',
    '이세진',
  ],

  departments: [
    {
      id: 'debate',
      name: '토론',
      manager: '김가영',
      color: '#956775',
      members: [
        { name: '안도현', role: '토론 게시물 제작', deadline: '수요일' },
      ],
    },
    {
      id: 'cardnews',
      name: '카드뉴스',
      manager: '서보형 · 김가영',
      color: '#526C9C',
      members: [
        {
          name: '김민성',
          role: '데일리 카드뉴스',
          deadline: '수요일',
        },
        {
          name: '백승헌',
          role: '데일리 카드뉴스',
          deadline: '목요일',
        },
        {
          name: '김세은',
          role: '주간 카드뉴스',
          deadline: '토요일',
          rotation: true,
        },
        {
          name: '송해림',
          role: '주간 카드뉴스',
          deadline: '토요일',
          rotation: true,
        },
      ],
    },
    {
      id: 'media',
      name: '콘텐츠 제작',
      manager: '박이진 · 김가영 · 김민우',
      color: '#805B8D',
      members: [
        {
          name: '박이진',
          role: 'AI 릴스 제작',
          deadline: '금요일',
        },
        {
          name: '김민우',
          role: '릴스 담당자',
          deadline: '토요일',
        },
        {
          name: '안수정',
          role: '릴스 담당자',
          deadline: '토요일',
        },
        {
          name: '이세진',
          role: '백과사전 제작',
          deadline: '토요일',
        },
        {
          name: '변성하',
          role: '백과사전 제작',
          deadline: '토요일',
        },
      ],
    },
    {
      id: 'instagram',
      name: '인스타그램',
      manager: '안수정',
      color: '#487E89',
      members: [
        {
          name: '안수정',
          role: '인스타그램 관리 및 게시물 업로드',
        },
      ],
    },
  ],
}

export const CONTENT_TYPES = [
  {
    id: 'daily',
    name: '데일리 뉴스',
    color: '#465E80',
    manager: '서보형 · 김가영',
  },
  {
    id: 'card_create',
    name: '카드뉴스-제작',
    color: '#526C9C',
    manager: '서보형 · 김가영',
  },
  {
    id: 'card_scrap',
    name: '카드뉴스-스크랩',
    color: '#487E89',
    manager: '안수정',
  },
  {
    id: 'encyclopedia',
    name: '백과사전',
    color: '#527B65',
    manager: '박이진 · 김가영 · 김민우',
  },
  {
    id: 'realtime',
    name: '실시간 콘텐츠',
    color: '#8D7657',
    manager: '박이진 · 김가영 · 김민우',
  },
  {
    id: 'ai_reels',
    name: 'AI 릴스',
    color: '#805B8D',
    manager: '박이진 · 김가영 · 김민우',
  },
  {
    id: 'debate_notice',
    name: '토론-안내',
    color: '#A16C78',
    manager: '김가영',
  },
  {
    id: 'debate_post',
    name: '토론-게시물',
    color: '#776A9B',
    manager: '김가영',
  },
] as const

export type ContentTypeId =
  typeof CONTENT_TYPES[number]['id'] | 'custom'

export const DEFAULT_CUSTOM_COLOR = '#737B87'

export const CONTENT_MANAGER: Record<string, string> =
  Object.fromEntries(
    CONTENT_TYPES.map(type => [type.id, type.manager])
  )

export const CONTENT_ASSIGNEES: Record<string, string[]> = {
  daily: ['김민성', '백승헌'],
  card_create: ['김민성', '백승헌', '김세은', '송해림'],
  card_scrap: [...ORGANIZATION.memberOrder],
  encyclopedia: ['이세진', '변성하'],
  realtime: [],
  ai_reels: ['박이진', '김민우', '안수정'],
  debate_notice: ['김가영'],
  debate_post: ['안도현'],
}

export function compareMembers(a: string, b: string) {
  const rankA = PRIORITY.indexOf(a)
  const rankB = PRIORITY.indexOf(b)

  if (rankA !== -1 && rankB !== -1) {
    return rankA - rankB
  }

  if (rankA !== -1) return -1
  if (rankB !== -1) return 1

  return a.localeCompare(b, 'ko')
}

export function getPrimaryMember(task: {
  assignees?: string[]
}) {
  return [...(task.assignees ?? [])]
    .filter(Boolean)
    .sort(compareMembers)[0] ?? ''
}

export function sortDailyTasks<T extends {
  assignees?: string[]
  deadline?: string | null
}>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => {
    const memberA = getPrimaryMember(a)
    const memberB = getPrimaryMember(b)

    if (!memberA && memberB) return 1
    if (memberA && !memberB) return -1

    return (
      compareMembers(memberA, memberB) ||
      String(a.deadline || '').localeCompare(
        String(b.deadline || '')
      )
    )
  })
}

export function getContentDefaults(type: string) {
  return {
    manager: CONTENT_MANAGER[type] ?? null,
    suggestedAssignees: [
      ...(CONTENT_ASSIGNEES[type] ?? []),
    ],
    deadlineTime: '23:59',
    timezone: 'Asia/Seoul',
  }
}