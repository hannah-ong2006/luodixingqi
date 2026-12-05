import type { Stage } from '../types'

/**
 * 第一个问题：你现在处于哪个阶段
 * phase 用来判断哪些步骤对你是「已经过去」的（老生可以跳过）
 */
export const STAGES: Stage[] = [
  { id: 'summer', name: '还没报到', phase: 0 },
  { id: 'military', name: '军训期间', phase: 2 },
  { id: 'fresh', name: '开学第一学期', phase: 3 },
  { id: 'sophomore1', name: '读完一学期了', phase: 4 },
  { id: 'sophomore', name: '大二', phase: 5 },
  { id: 'junior', name: '大三', phase: 6 },
  { id: 'senior', name: '大四', phase: 7 },
]

export const STAGE_MAP: Record<string, Stage> = Object.fromEntries(
  STAGES.map((s) => [s.id, s]),
)
