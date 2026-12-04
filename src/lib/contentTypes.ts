export const CONTENT_TYPES = [
  {
    id: 'daily',
    name: '데일리 뉴스',
    color: '#465E80',
  },
  {
    id: 'card_create',
    name: '카드뉴스-제작',
    color: '#526C9C',
  },
  {
    id: 'card_scrap',
    name: '카드뉴스-스크랩',
    color: '#487E89',
  },
  {
    id: 'encyclopedia',
    name: '백과사전',
    color: '#527B65',
  },
  {
    id: 'realtime',
    name: '실시간 콘텐츠',
    color: '#8D7657',
  },
  {
    id: 'ai_reels',
    name: 'AI 릴스',
    color: '#805B8D',
  },
  {
    id: 'debate_notice',
    name: '토론-안내',
    color: '#A16C78',
  },
  {
    id: 'debate_post',
    name: '토론-게시물',
    color: '#776A9B',
  },
] as const

export type ContentTypeId =
  typeof CONTENT_TYPES[number]['id'] | 'custom'

export const DEFAULT_CUSTOM_COLOR = '#737B87'

export function compareMembers(a: string, b: string) {
  return a.localeCompare(b, 'ko')
}
