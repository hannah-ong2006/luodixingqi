/**
 * 综测评分规则表 —— 逐条照《武汉大学地球与空间科学技术学院本科学生素质综合测评实施细则》
 * （2026 年 7 月）的附件 1、附件 2 抄下来，分值和档位没有改动。
 *
 * 附件 1：基本素质（A1—A5，每项基准 20 分，只减分）
 * 附件 2：实践与创新能力（C1—C5，记实加分，各项上限 30/25/30/25/20，合计上限 100）
 * 综测总分 F = F1×10% + F2×75% + F3×15%
 */
import type { RecCat } from '../types'

/** 角色 / 作者次序的折算 */
export interface RecRole {
  label: string
  /** 乘多少（1 = 满分） */
  f?: number
  /** 直接给一个固定分，比如「其余作者计 0.5 分」 */
  fixed?: number
  /** 分不按表算，由自己填（文件里写「按指导老师认定的工作量」那种） */
  manual?: boolean
}

/** 特殊折算：I 类竞赛 150%、特等奖 120%、评选超 2 次 70% 之类 */
export interface RecBoost {
  label: string
  /** 乘 */
  mul?: number
  /** 加（转化成果之类） */
  add?: number
  /** 直接按某个总分算（I 类竞赛国家级一等及以上按 C3 满分） */
  setScore?: number
}

export type RecRuleKind = 'matrix' | 'manual' | 'hours'

export interface RecRule {
  id: string
  cat: RecCat
  /** 页面上分组用，比如「先进党支部」 */
  group: string
  /** 规则名，也写进导出的明细里 */
  title: string
  kind?: RecRuleKind
  /** 级别 / 类别 */
  rows?: string[]
  /** 等级 / 角色对应的档位（有 matrix 时才有） */
  cols?: string[]
  /** rows × cols 的分值；没有 cols 时是 rows × 1 */
  matrix?: number[][]
  /** 作者次序、项目角色这类折算，选了之后乘上去 */
  roles?: RecRole[]
  boosts?: RecBoost[]
  /** 手动填分的范围（kind = 'manual'） */
  manual?: { min: number; max: number; unit: string }
  /** 数量：篇 / 次 / 小时 */
  qty?: { label: string; unit: string }
  /** 最多列几条（多出来的留着，只是不进这张表） */
  maxCount?: number
  /** 这一条规则自己的封顶，比如科技发明上限 6 分 */
  maxScore?: number
  /** 文件里的出处 */
  src: string
  note?: string
}

export interface CatInfo {
  cat: RecCat
  name: string
  /** 这一栏在综测里的上限 */
  cap: number
  desc: string
}

export const CAT_INFO: Record<RecCat, CatInfo> = {
  C1: {
    cat: 'C1',
    name: '学术论文与作品（C1）',
    cap: 30,
    desc: '见刊的论文、公开发表的文学 / 艺术 / 新闻作品。完成单位应为武汉大学。',
  },
  C2: {
    cat: 'C2',
    name: '科技发明与大学生科研（C2）',
    cap: 25,
    desc: '大创等大学生科研项目结题经学校评定，或取得发明专利。',
  },
  C3: {
    cat: 'C3',
    name: '学科竞赛与文体竞赛（C3）',
    cap: 30,
    desc: '校级及以上学科竞赛以学校认定的竞赛名单为准；同一项目多个奖只计最高。',
  },
  C4: {
    cat: 'C4',
    name: '社会活动与社会实践（C4）',
    cap: 25,
    desc: '先进集体、先进个人、报告获奖。同一事迹只计最高分，不累加。',
  },
  C5: {
    cat: 'C5',
    name: '技能培训及其他（C5）',
    cap: 20,
    desc: '外语、技能证书、软著与专利、理论学习、通报表扬、志愿与实践、对外交流。',
  },
  EXP: {
    cat: 'EXP',
    name: '成长经历',
    cap: 0,
    desc: '比赛参与、社团、课程项目、讲座，这些不一定进综测表，但都是自己的经历。',
  },
}

/* ═══════════════════════════════════════════════════════
   附件 2 · C1 学术论文及作品（上限 30 分）
   ═══════════════════════════════════════════════════════ */

const C1_PAPER: RecRule = {
  id: 'c1-paper',
  cat: 'C1',
  group: '学术论文',
  title: '学术论文',
  rows: [
    'SCI 期刊论文 · 1 区',
    'SCI 期刊论文 · 2 区',
    'SCI 期刊论文 · 其他区',
    'CCF 论文 · A 类',
    'CCF 论文 · B 类',
    'CCF 论文 · C 类',
    'EI 论文 · 期刊',
    'EI 论文 · 会议',
    'IEEE 会议',
    '中文核心期刊',
    '专业相关的外文非核心期刊（一般学术期刊）',
    '专业相关的中文非核心期刊（一般学术期刊）',
  ],
  matrix: [[15], [12], [10], [15], [12], [10], [6], [4], [4], [4], [4], [3]],
  roles: [
    { label: '第一作者（或导师一作、你是二作）', f: 1 },
    { label: '第二作者', f: 0.5 },
    { label: '第三作者', f: 0.3 },
    { label: '第四作者', f: 0.2 },
    { label: '第五作者', f: 0.1 },
  ],
  maxCount: 3,
  src: '附件 2 · 表 1',
  note: '重点学术论文计到第五作者；共同一作按标注人数平均分第一作者的分；不同论文按篇累加，上限 3 篇；收录在预警名单里的不列入。',
}

const C1_WORK: RecRule = {
  id: 'c1-work',
  cat: 'C1',
  group: '文学、艺术、新闻作品',
  title: '公开发表的作品',
  rows: [
    '国家级权威报刊或媒体（1 类）',
    '省级重要报刊或媒体（1 类）',
    '其它公开发行的报刊或地方新闻媒体、学校主办的公开发行报刊或媒体（1 类）',
    '学校主办的其它报刊或媒体（2 类）',
    '学院主办的内部刊物或媒体（3 类）',
  ],
  matrix: [[5], [3], [2], [1], [0.5]],
  roles: [
    { label: '第一作者', f: 1 },
    { label: '第二作者', f: 0.5 },
    { label: '第三作者', f: 0.3 },
    { label: '第四作者（仅 1 类作品）', f: 0.2 },
  ],
  maxCount: 3,
  src: '附件 2 · 表 2',
  note: '1 类作品计到第四作者，2 类到第三作者，3 类到第二作者；院级及以上团学骨干发表的 2、3 类作品，只列前 3 篇；同一作品只计最高分；上限 3 篇。',
}

/* ═══════════════════════════════════════════════════════
   附件 2 · C2 科技发明与大学生科研（上限 25 分）
   ═══════════════════════════════════════════════════════ */

const C2_PROJECT: RecRule = {
  id: 'c2-project',
  cat: 'C2',
  group: '大学生科研项目',
  title: '大学生科研项目（大创等）',
  rows: [
    '国家级大学生科研项目 · 优秀',
    '国家级大学生科研项目 · 良好',
    '国家级大学生科研项目 · 合格',
    '省级大学生科研项目 · 优秀',
    '省级大学生科研项目 · 良好',
    '省级大学生科研项目 · 合格',
    '校级大学生科研项目 · 立项并结题',
  ],
  matrix: [[10], [8], [6], [5], [4], [3], [2]],
  roles: [
    { label: '负责人（项目只有你一人参与）', f: 1 },
    { label: '负责人（多人参与，按一半计）', f: 0.5 },
    { label: '队员（按指导老师认定的工作量填分）', manual: true },
  ],
  src: '附件 2 · 表 3',
  note: '多人参与的，负责人按一半计，另一半由队员按指导老师认定的实际工作量分配。',
}

const C2_PATENT: RecRule = {
  id: 'c2-patent',
  cat: 'C2',
  group: '国家发明专利',
  title: '国家发明专利',
  rows: ['国家发明专利 · 授权', '国家发明专利 · 实质审查'],
  matrix: [[10], [3]],
  roles: [
    { label: '第一作者（或导师一作、你是二作）', f: 1 },
    { label: '第二作者', f: 0.5 },
    { label: '第三作者', f: 0.3 },
    { label: '第四作者', f: 0.2 },
  ],
  boosts: [{ label: '成果转化（开发推广、技术转让）+10 分', add: 10 }],
  maxCount: 2,
  src: '附件 2 · 表 3',
  note: '完成单位应为武汉大学；按篇累加，上限 2 篇；成果转化每项额外加 10 分。',
}

/* ═══════════════════════════════════════════════════════
   附件 2 · C3 学科竞赛与文体竞赛（上限 30 分）
   ═══════════════════════════════════════════════════════ */

const C3_CONTEST: RecRule = {
  id: 'c3-contest',
  cat: 'C3',
  group: '学科竞赛 / 文体竞赛',
  title: '竞赛获奖',
  rows: ['国际竞赛', '全国竞赛', '省级竞赛', '校级竞赛', '院级竞赛'],
  cols: [
    '一等奖（金）· 第 1 名',
    '二等奖（银）· 第 2—4 名',
    '三等奖（铜）· 第 5—8 名',
    '优秀奖 · 第 9—30 名',
  ],
  matrix: [
    [12, 10, 8, 5],
    [10, 8, 6, 4],
    [7, 5, 4, 3],
    [5, 4, 3, 2],
    [2, 1.5, 1, 0.5],
  ],
  roles: [
    { label: '主力队员 / 负责人（计满分）', f: 1 },
    { label: '集体项目其余队员（按 50% 计）', f: 0.5 },
    { label: '工作人员（按 30% 计）', f: 0.3 },
  ],
  boosts: [
    { label: 'I 类竞赛的其他奖项 ×150%', mul: 1.5 },
    { label: '特等奖 ×120%', mul: 1.2 },
    { label: 'I 类竞赛国家级一等奖及以上主力队员（前五）→ C3 按满分 30 分', setScore: 30 },
    { label: '参加 I 类竞赛但没获奖，按该级别优秀奖 ×50%', mul: 0.5 },
  ],
  src: '附件 2 · 表 4',
  note: 'I 类竞赛指中国国际大学生创新大赛、「挑战杯」课外学术科技作品竞赛、「挑战杯」创业计划竞赛、全国大学生数学建模竞赛、全国大学生电子设计竞赛。同一项目获不同等级奖只计最高分。',
}

/* ═══════════════════════════════════════════════════════
   附件 2 · C4 社会活动与社会实践（上限 25 分）
   ═══════════════════════════════════════════════════════ */

/** C4 每一条都能用的折算 */
const C4_BOOSTS: RecBoost[] = [
  { label: '这一表彰一学年评选超过 2 次（按 70% 计）', mul: 0.7 },
  { label: '担任学生骨干满一届或一学年（按 50% 计）', mul: 0.5 },
]

const C4_BRANCH: RecRule = {
  id: 'c4-branch',
  cat: 'C4',
  group: '先进党支部',
  title: '先进党支部',
  rows: ['国家级样板党支部', '省级样板党支部', '校级样板党支部'],
  cols: ['党支部书记', '党支部副书记', '其他支委', '支部其他成员'],
  matrix: [
    [15, 12, 8, 5],
    [12, 8, 5, 3],
    [8, 5, 3, 1],
  ],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
}

const C4_LEAGUE: RecRule = {
  id: 'c4-league',
  cat: 'C4',
  group: '团委集体荣誉',
  title: '武汉大学五四红旗团委 / 共青团工作先进单位 / 共青团工作进步奖',
  rows: ['武汉大学五四红旗团委、共青团工作先进单位、共青团工作进步奖'],
  cols: ['团委委员', '部门负责人', '部门成员', '各支部主要支委', '各支部其他支委 / 班委', '各支部其他成员'],
  matrix: [[10, 8, 6, 4, 3, 2]],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
}

const C4_UNION: RecRule = {
  id: 'c4-union',
  cat: 'C4',
  group: '学生会集体荣誉',
  title: '武汉大学优秀学生会',
  rows: ['武汉大学优秀学生会'],
  cols: ['主席团成员', '部门负责人', '部门成员'],
  matrix: [[8, 6, 3]],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
}

const C4_TUANZHI: RecRule = {
  id: 'c4-tuanzhi',
  cat: 'C4',
  group: '先进团支部',
  title: '先进团支部 / 月度优秀主题团日活动',
  rows: ['五四红旗团支部', '校级先进团支部', '院级先进团支部', '武汉大学月度优秀（十佳）主题团日活动'],
  cols: ['团支部书记', '班长（兼任团支部副书记）', '其他支委', '其他班委', '支部其他成员'],
  matrix: [
    [8, 6, 3, 2.5, 2],
    [5, 3, 2, 1.5, 1],
    [3, 2, 1, 0.8, 0.5],
    [1, 0.8, 0.6, 0.6, 0.5],
  ],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
}

const C4_CLASS: RecRule = {
  id: 'c4-class',
  cat: 'C4',
  group: '先进班集体',
  title: '先进班集体',
  rows: ['先进班集体标兵', '校级先进班集体', '院级先进班集体'],
  cols: ['班长', '团支部书记', '其他班委', '其他支委', '班级其他成员'],
  matrix: [
    [8, 6, 3, 2.5, 2],
    [5, 3, 2, 1.5, 1],
    [3, 2, 1, 0.8, 0.5],
  ],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
}

const C4_DORM: RecRule = {
  id: 'c4-dorm',
  cat: 'C4',
  group: '文明寝室',
  title: '文明寝室',
  rows: ['文明寝室标兵', '校级文明寝室'],
  cols: ['寝室长', '寝室成员'],
  matrix: [
    [4, 2],
    [3, 1],
  ],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
}

const C4_OTHER: RecRule = {
  id: 'c4-other',
  cat: 'C4',
  group: '其他先进集体',
  title: '其他先进集体',
  rows: ['省级及以上', '校级', '院级'],
  cols: ['主要负责人', '次要负责人（不超过 2 人）', '成员'],
  matrix: [
    [8, 6, 2],
    [5, 3, 1],
    [3, 2, 0.5],
  ],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
  note: '主要负责人、次要负责人要能提供写明分工的证明。',
}

const C4_PERSON: RecRule = {
  id: 'c4-person',
  cat: 'C4',
  group: '先进个人、积极分子',
  title: '先进个人 / 积极分子',
  rows: [
    '国家级先进个人、积极分子',
    '省级优秀共产党员、省级优秀团干、省级优秀团员、省级三好学生、省级学生社会实践活动先进个人',
    '校级优秀共产党员、校级榜样珞珈、校级十大珞珈风云学子、校级十大杰出青年、校级优秀共青团干部、校级优秀学生干部、校级优秀团员、校级社会活动积极分子',
    '校级优秀青年志愿者、校级学生社会实践先进个人、校级共青团理论学习先进个人、校级科技创新先进个人、校级未来学院优秀学员、校级阳光体育运动先进个人、校心理健康教育活动积极分子、校金秋系列活动先进个人',
    '院级优秀共产党员、院级优秀共青团干部、院级优秀学生干部、院级优秀共青团员、院级社会活动积极分子、院级未来学院优秀学员、党校优秀学员、团校优秀学员、院学生会评议优秀负责人、院团委评议优秀负责人',
    '院级优秀青年志愿者、院团委评议优秀成员、院学生会评议优秀成员',
    '院级理论学习先进个人、院级志愿活动积极分子',
  ],
  matrix: [[15], [12], [8], [6], [5], [3], [1]],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
  note: '院级理论学习先进个人以学期度表彰名单为准；每学期志愿服务满 12 小时且有证明，可认定为院级志愿服务积极分子。',
}

const C4_REPORT: RecRule = {
  id: 'c4-report',
  cat: 'C4',
  group: '调查报告 / 实践报告获奖',
  title: '社会调查报告、社会实践报告获奖',
  rows: ['国家级', '省级', '校级', '院级'],
  cols: ['一等奖', '二等奖', '三等奖', '参加'],
  matrix: [
    [8, 6, 4, 0.5],
    [6, 4, 3, 0.5],
    [4, 3, 2, 0.5],
    [2, 1.5, 1, 0.5],
  ],
  roles: [
    { label: '前两名作者（计满分）', f: 1 },
    { label: '起次要作用的作者（不超过 3 人，按 50% 计）', f: 0.5 },
    { label: '其余作者（固定 0.5 分）', fixed: 0.5 },
  ],
  boosts: C4_BOOSTS,
  src: '附件 2 · 表 5',
}

/* ═══════════════════════════════════════════════════════
   附件 2 · C5 技能培训及其他（上限 20 分）
   ═══════════════════════════════════════════════════════ */

const C5_LANG: RecRule = {
  id: 'c5-lang',
  cat: 'C5',
  group: '外语类技能',
  title: '外语等级考试',
  rows: [
    '四级 [425, 550)',
    '四级 [550, 710]',
    '六级 [425, 550)',
    '六级 [550, 710]',
    '雅思 [6.0, 6.5)',
    '雅思 [6.5, 7.0)',
    '雅思 [7.0, 7.5)',
    '雅思 [7.5, 9)',
    '托福 [60, 79)',
    '托福 [79, 94)',
    '托福 [94, 102)',
    '托福 [102, 120]',
    '其他外语类考试',
  ],
  matrix: [[2], [3], [3], [4], [3], [4], [5], [6], [3], [4], [5], [6], [3]],
  src: '附件 2 · 表 6',
  note: '每学年每类限一项，每次成绩只能用一次。',
}

const C5_SKILL: RecRule = {
  id: 'c5-skill',
  cat: 'C5',
  group: '其他技能证书',
  title: '技能培训证书',
  rows: [
    '计算机等级考试二级以上、程序员考试中级以上及其他同等以上',
    '其他各类培训（驾驶、各类裁判、钢琴等）',
  ],
  matrix: [[2], [2]],
  src: '附件 2 · 表 7',
  note: '每学期每类限一次，每项证书只能用一次。',
}

const C5_INVENT: RecRule = {
  id: 'c5-invent',
  cat: 'C5',
  group: '科技发明',
  title: '软件著作权 / 实用新型 / 外观设计',
  rows: ['软件著作权', '实用新型专利', '外观设计专利'],
  matrix: [[3], [3], [3]],
  roles: [
    { label: '唯一作者（计满分）', f: 1 },
    { label: '两位作者 · 第一作者（60%）', f: 0.6 },
    { label: '两位作者 · 第二作者（40%）', f: 0.4 },
    { label: '三位及以上 · 第一作者（50%）', f: 0.5 },
    { label: '三位及以上 · 第二作者（30%）', f: 0.3 },
    { label: '三位及以上 · 第三作者（20%）', f: 0.2 },
  ],
  boosts: [{ label: '转化为成果（开发推广、技术转让）+6 分，不受上限限制', add: 6 }],
  maxScore: 6,
  maxCount: 2,
  src: '附件 2 · 表 8',
  note: '这一类合计上限 6 分，每类最多 2 篇；转化成果的额外 6 分不占这个上限。',
}

const C5_THEORY: RecRule = {
  id: 'c5-theory',
  cat: 'C5',
  group: '理论学习',
  title: '理论学习培训',
  rows: [
    '校级青马工程培训班 · 优秀学员（每学年计一次）',
    '院级青马工程培训班 · 优秀学员',
    '院级青马工程培训班 · 结业',
    '发展对象培训班、入党积极分子培训班 · 优秀学员',
    '发展对象培训班、入党积极分子培训班 · 结业',
    '团校学习 · 优秀学员',
    '团校学习 · 结业',
    '「未来学院」培训 · 优秀学员',
    '「未来学院」培训 · 结业',
    '心理健康培训 · 校级',
    '心理健康培训 · 院级',
    '院级及以上的讲座、学术论坛',
  ],
  matrix: [[6], [6], [4], [4], [2], [3], [2], [3], [2], [3], [2], [2]],
  src: '附件 2 · 表 9',
  note: '每学期每类限一次。',
}

const C5_PRAISE: RecRule = {
  id: 'c5-praise',
  cat: 'C5',
  group: '通报表扬',
  title: '通报表扬',
  rows: ['国家级及以上', '省级及以上', '校级', '院级'],
  matrix: [[12], [8], [6], [4]],
  maxScore: 12,
  maxCount: 3,
  src: '附件 2 · 表 10',
  note: '上限 12 分，最多算 3 次。',
}

const C5_VOLUNTEER: RecRule = {
  id: 'c5-volunteer',
  cat: 'C5',
  group: '志愿服务',
  title: '学年志愿服务时长',
  kind: 'hours',
  qty: { label: '本学年志愿服务总时长', unit: '小时' },
  src: '附件 2 · 五（1）',
  note: '学年总时长超过 20 小时，超出部分每满 5 小时加 1.5 分，上限 6 分。校外志愿时长要先经学校或学院团委审核。',
}

const C5_PRACTICE: RecRule = {
  id: 'c5-practice',
  cat: 'C5',
  group: '寒暑期社会实践',
  title: '寒暑期社会实践',
  rows: ['寒暑期社会实践（每次 2 分）'],
  matrix: [[2]],
  maxCount: 2,
  src: '附件 2 · 五（2）',
  note: '每次 2 分，上限 4 分（也就是最多算 2 次）。',
}

const C5_EXCHANGE: RecRule = {
  id: 'c5-exchange',
  cat: 'C5',
  group: '国际交流',
  title: '国际交流营 / 对外交流',
  rows: ['国际交流营及各种对外交流活动（每次 3 分）'],
  matrix: [[3]],
  maxCount: 2,
  src: '附件 2 · 五（3）',
  note: '每次 3 分，上限 6 分（最多算 2 次）。',
}

const C5_EVENT: RecRule = {
  id: 'c5-event',
  cat: 'C5',
  group: '学院组织的重大活动',
  title: '学院组织的重大活动（学院认定）',
  kind: 'manual',
  manual: { min: 1, max: 4, unit: '次' },
  maxScore: 12,
  src: '附件 2 · 五（4）',
  note: '视活动情况每次 1—4 分，要学院认定；合计上限 12 分。',
}

/* ── 成长经历：不一定进综测表，但值得记下来 ───── */

const EXP_HONOUR: RecRule = {
  id: 'exp-honour',
  cat: 'EXP',
  group: '奖项与荣誉',
  title: '奖学金、荣誉称号、其他表彰',
  src: '自己记的',
  note: '奖学金、荣誉称号不在这张综测表里，但填报名表、评奖材料时要写，记在这里一键导出。',
}

const EXP_ACT: RecRule = {
  id: 'exp-act',
  cat: 'EXP',
  group: '经历',
  title: '参与过的活动、项目、课程、社团',
  src: '自己记的',
  note: '写在成长经历里，填报名表时能直接用。',
}

export const REC_RULES: RecRule[] = [
  C1_PAPER,
  C1_WORK,
  C2_PROJECT,
  C2_PATENT,
  C3_CONTEST,
  C4_BRANCH,
  C4_LEAGUE,
  C4_UNION,
  C4_TUANZHI,
  C4_CLASS,
  C4_DORM,
  C4_OTHER,
  C4_PERSON,
  C4_REPORT,
  C5_LANG,
  C5_SKILL,
  C5_INVENT,
  C5_THEORY,
  C5_PRAISE,
  C5_VOLUNTEER,
  C5_PRACTICE,
  C5_EXCHANGE,
  C5_EVENT,
  EXP_HONOUR,
  EXP_ACT,
]

export const RULE_MAP: Record<string, RecRule> = Object.fromEntries(
  REC_RULES.map((r) => [r.id, r]),
)

/* ═══════════════════════════════════════════════════════
   附件 1 · 基本素质减分项（每项基准 20 分，最多减到 0）
   ═══════════════════════════════════════════════════════ */

export type BasicPart = 'A1' | 'A2' | 'A3' | 'A4' | 'A5'

export interface DeductRule {
  id: string
  part: BasicPart
  label: string
  /** 每次减多少 */
  per: number
}

export const PART_INFO: Record<BasicPart, { name: string; full: string }> = {
  A1: { name: '思想政治表现', full: '政治理论学习、团校党校、评议、集体活动' },
  A2: { name: '个人品德修养', full: '道德规范、劳动教育、志愿服务、寝室卫生' },
  A3: { name: '学习态度状况', full: '学风、考试纪律、注册、旷课迟到' },
  A4: { name: '组织纪律观念', full: '法律法规、校纪校规、宿舍与网络' },
  A5: { name: '身心健康素质', full: '体测、课外体育、心理测评' },
}

export const DEDUCT_RULES: DeductRule[] = [
  { id: 'a1-tuanxiao', part: 'A1', label: '报名团校学习但未结业', per: 8 },
  { id: 'a1-dangxiao', part: 'A1', label: '报名党校学习但未结业', per: 8 },
  { id: 'a1-fazhan', part: 'A1', label: '参加党员发展对象培训班但未结业', per: 8 },
  { id: 'a1-dangyuan', part: 'A1', label: '参加中共党员（含预备党员）培训但未结业', per: 8 },
  { id: 'a1-tuanyuan-pj', part: 'A1', label: '团员教育评议基本合格', per: 8 },
  { id: 'a1-tuanyuan-bhg', part: 'A1', label: '团员教育评议不合格', per: 20 },
  { id: 'a1-dangyuan-pj', part: 'A1', label: '党员民主评议基本合格', per: 8 },
  { id: 'a1-dangyuan-bhg', part: 'A1', label: '党员民主评议不合格', per: 20 },
  {
    id: 'a1-jiti',
    part: 'A1',
    label: '未履行请假手续，无故不参加政治理论学习、班团会、主题团日、主题党日等集体活动',
    per: 4,
  },
  { id: 'a1-yanzhong', part: 'A1', label: '违反四项基本原则，参与违背社会主义核心价值观等活动', per: 20 },

  { id: 'a2-chufen', part: 'A2', label: '因违反公民道德规范等被纪律处分', per: 20 },
  { id: 'a2-tongbao', part: 'A2', label: '被学院通报批评', per: 12 },
  { id: 'a2-laodong', part: 'A2', label: '无故不参加劳动教育、志愿服务及其他集体活动', per: 4 },
  { id: 'a2-sushe', part: 'A2', label: '所在寝室在学院寝室卫生评比中不合格（或差）', per: 2 },

  { id: 'a3-chufen', part: 'A3', label: '因违反学术道德、考试规定、旷课违纪被纪律处分', per: 20 },
  { id: 'a3-tongbao', part: 'A3', label: '被学院通报批评', per: 12 },
  { id: 'a3-xueshu', part: 'A3', label: '其他学术不端行为', per: 10 },
  { id: 'a3-zhuce', part: 'A3', label: '不经批准未按时到校注册', per: 8 },
  { id: 'a3-kuangke', part: 'A3', label: '旷课', per: 4 },
  { id: 'a3-chidao', part: 'A3', label: '上课迟到、早退', per: 2 },
  { id: 'a3-renwu', part: 'A3', label: '不按时完成学习任务', per: 2 },

  { id: 'a4-chufen', part: 'A4', label: '因违反法律法规、扰乱公共秩序、违反住宿管理规定被纪律处分', per: 20 },
  { id: 'a4-tongbao', part: 'A4', label: '被学院通报批评', per: 12 },
  { id: 'a4-shetuan', part: 'A4', label: '组织、参加未经批准的社团或组织，造成不良影响', per: 20 },
  { id: 'a4-wangluo', part: 'A4', label: '违反网络使用规定，编造、发布、传播虚假有害信息', per: 20 },
  { id: 'a4-yongdian', part: 'A4', label: '不遵守宿舍管理规定、违规用电', per: 4 },
  { id: 'a4-shaicha', part: 'A4', label: '未按时参加或登记筛查、检查', per: 4 },
  { id: 'a4-lihan', part: 'A4', label: '离校离汉未请假报备', per: 20 },
  { id: 'a4-gongwei', part: 'A4', label: '突发公共卫生事件中不服从统一管理规定', per: 20 },

  { id: 'a5-tice', part: 'A5', label: '体质健康测试成绩不合格（低于 50 分）', per: 20 },
  { id: 'a5-tiyu', part: 'A5', label: '无请假、无正当理由不参加学院组织的课外体育活动', per: 20 },
  { id: 'a5-xinli', part: 'A5', label: '未按要求参与学年度统一心理测评', per: 20 },
  { id: 'a5-xinli2', part: 'A5', label: '未按要求参与随机抽取的心理测评', per: 20 },
]

export const DEDUCT_MAP: Record<string, DeductRule> = Object.fromEntries(
  DEDUCT_RULES.map((d) => [d.id, d]),
)
