import type { PortalLink } from '../types'

/**
 * 珞珈直达 —— 真实可点的校内入口目录
 *
 * 说明（重要）：
 * 智慧珞珈统一使用学校 CAS 单点登录，且服务器返回
 *   X-Frame-Options: SAMEORIGIN
 * 这意味着它**不能被嵌入任何第三方网页**。所以这里的做法是：
 * 点击后在新标签页打开真实地址，你在那边登录一次，之后浏览器记住会话，
 * 再点就是直接进去。回到本页时会提示“欢迎回来”。
 *
 * status 说明：
 *   verified   = 我实测过，地址可达
 *   unverified = 我没能实测（需要登录或被网络策略拦截），地址来自官方公开页面，
 *                建议你登录后把地址栏的真实 URL 发我，我替换成精确深链
 */

export const PORTAL_LINKS: PortalLink[] = [
  // ── 教务学习 ──────────────────────────────────────────────
  {
    id: 'zhlj',
    title: '智慧珞珈',
    group: '教务学习',
    url: 'https://zhlj.whu.edu.cn/',
    desc: '学校一站式服务大厅。课表、成绩、综测、评奖、缴费、场馆预约都在这里。',
    tip: '第一次点会跳统一身份认证，登录一次后面就记住了。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'zongce',
    title: '综合素质测评系统',
    group: '教务学习',
    url: 'https://zhcp.whu.edu.cn/studentIndex',
    desc: '综测填报、材料提交、结果公示都在这里。评奖学金、评优、推免资格都看这一份分数，学院不出别的排名证明。',
    tip: '每年 9 月填，申请与材料提交只有一个截止时间，材料提前备齐。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'jwgl',
    title: '本科教务系统',
    group: '教务学习',
    url: 'https://jwgl.whu.edu.cn/',
    desc: '选课、查课表、查成绩、看培养方案完成度、报名大创和学科竞赛。',
    tip: '选课开放时间很短，建议提前把课表排好，开抢前 5 分钟就在这个页面等着。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'xuanke',
    title: '选课（直达选课页）',
    group: '教务学习',
    url: 'https://jwgl.whu.edu.cn/xsxk/zzxkyzb_cxZzxkYzbIndex.html?gnmkdm=N253512&layout=default',
    desc: '一点就是选课界面，不用再从教务系统首页一层层点进去。',
    tip: '必修课学校已经排好，要抢的是通识课和体育。开选前一分钟刷新一次这个页面就够。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'uc',
    title: '本科生院',
    group: '教务学习',
    url: 'https://uc.whu.edu.cn/',
    desc: '全校本科教学的官方门户。校历、培养方案、转专业、辅修、竞赛认定目录都在这。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'uc-calendar',
    title: '校历（2026-2027）',
    group: '教务学习',
    url: 'https://uc.whu.edu.cn/xl.htm',
    desc: '开学、军训、放假、考试周的准确日期。规划时间就靠它。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'uc-chongxiu',
    title: '重修 / 重考规则',
    group: '教务学习',
    url: 'https://uc.whu.edu.cn/xs/xkytk/zx.htm',
    desc: '考试不及格怎么办：开了重考课头可申请重考（合格记 60 分），没开就重修。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'uc-zhongqituike',
    title: '中期退课',
    group: '教务学习',
    url: 'https://uc.whu.edu.cn/xs/xkytk/zqtk.htm',
    desc: '每学期第 8 周发通知、第 9 周自己退，最多退一门，退课记 W 不进 GPA。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'uc-huankao',
    title: '缓考',
    group: '教务学习',
    url: 'https://uc.whu.edu.cn/xs/xkytk/hk.htm',
    desc: '考试当天来不了，事前找学院教学秘书办缓考，成绩按卷面分记。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'uc-xuanke-shuoming',
    title: '选课说明（本科生院）',
    group: '教务学习',
    url: 'https://uc.whu.edu.cn/xs/xkytk/xk.htm',
    desc: '新生第一学期课程由学院预排、两周内确认；开学两周内可试听改选。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'library',
    title: '图书馆',
    group: '教务学习',
    url: 'https://www.lib.whu.edu.cn/',
    desc: '借书、续借、预约研修间、进数据库查文献。',
    tip: '校外访问数据库要走学校的 VPN 或 CARSI。',
    needLogin: true,
    status: 'unverified',
  },

  // ── 创新创业 ──────────────────────────────────────────────
  {
    id: 'cxcy',
    title: '大学生创新创业训练计划（大创平台）',
    group: '创新创业',
    url: 'https://jwgl.whu.edu.cn/sii-app/index.html#/platformIndex',
    desc: '一点就是大创平台首页。项目申报、中期检查、结题、查自己的项目，都从这里进。',
    tip: '大创结题“良好”及以上，在推免学术加分里能算分（国家级一般项目良好：组长 1 分、组员 0.6 分）。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'competition',
    title: '学科竞赛',
    group: '创新创业',
    url: 'https://uc.whu.edu.cn/xkjs.htm',
    desc: '竞赛通知、校内选拔报名、获奖认定。本科生院「学科竞赛」栏目，华中杯、数模国赛、电赛培训、创新杯的通知都发在这里。',
    tip: '不是所有比赛都算推免加分。报名前先查《推免学术活动加分学科竞赛级别列表》。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'uc-cxxf',
    title: '创新学分',
    group: '创新创业',
    url: 'https://uc.whu.edu.cn/xs/cxsj/cxxf.htm',
    desc: '竞赛获奖、大创结题、论文专利换创新学分的规则，本科生院公开页，不用登录。',
    tip: '创新学分还能冲抵选修课学分，另一页叫「创新学分冲抵选修课程学分」。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'luojia-fund',
    title: '珞珈本科生创新研究基金',
    group: '创新创业',
    url: 'https://zhlj.whu.edu.cn/',
    desc: '校级本科生科研项目。结题优秀的话，推免加分比国家级大创一般项目还高（组长 5 分）。',
    needLogin: true,
    status: 'unverified',
  },

  // ── 生活服务 ──────────────────────────────────────────────
  {
    id: 'card',
    title: '珞珈 e 卡（手机端）',
    group: '生活服务',
    url: 'https://zhlj.whu.edu.cn/',
    desc: '食堂、浴室、开水、洗衣、门禁、图书馆都刷它。珞珈 e 卡只在手机上用：打开智慧珞珈 App，进「珞珈 e 卡」，充值、挂失、消费记录都在里面；电脑端网页上办不了。',
    tip: '丢了先在 App 里挂失冻结，再去服务点补办，别等别人刷完。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'network',
    title: '校园网 / VPN 申请',
    group: '生活服务',
    url: 'https://hall.whu.edu.cn/infoplus/form/CSSQ/start',
    desc: 'VPN 的申请表单，学校网上办事大厅里填，提交后按提示等开通。校外访问教务、数据库、图书馆要连 VPN。',
    tip: '填表要登录统一身份认证；开通后按网络中心给的客户端说明配置。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'hospital',
    title: '武汉大学医院（校医院）',
    group: '生活服务',
    url: 'http://hospital.whu.edu.cn/',
    desc: '官网：各学部校医院位置、就医流程、医保报销细则。',
    tip: '预约挂号在「武大校医院」微信公众号上办，不在电脑网页里。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'counsel',
    title: '大学生心理健康教育中心',
    group: '生活服务',
    url: 'http://xlzx.whu.edu.cn/',
    desc: '官网：个体咨询、团体辅导、QQ 在线咨询、心理测评与心理健康课。',
    tip: '预约在智慧珞珈或信息门户的「学生心理服务」板块；预约助理电话 027-68772029。',
    needLogin: false,
    status: 'verified',
  },

  // ── 党团组织 ──────────────────────────────────────────────
  {
    id: 'zhtj',
    title: '智慧团建',
    group: '党团组织',
    url: 'https://zhtj.youth.cn/zhtj/',
    desc: '团组织关系转接。高中转来的团员关系要在大一完成转接，否则影响后续推优。',
    tip: '开学两周内办完，别拖。转接时接收组织填“武汉大学地球与空间科学技术学院团委”。',
    needLogin: true,
    status: 'verified',
  },
  {
    id: 'zyh',
    title: '志愿汇',
    group: '党团组织',
    url: 'https://www.zyh365.com/',
    desc: '志愿时长记录。注册后申请加入院青年志愿者协会。',
    tip: '推免综测里，“连续三学年每学年满 18 小时”或“累计满 50 小时”能拿 10 分。',
    needLogin: true,
    status: 'unverified',
  },

  // ── 就业深造 ──────────────────────────────────────────────
  {
    id: 'job',
    title: '学生就业指导与服务中心',
    group: '就业深造',
    url: 'https://xsjy.whu.edu.cn/',
    desc: '校招信息、宣讲会、简历门诊、就业协议签订。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'gs',
    title: '研究生院',
    group: '就业深造',
    url: 'https://gs.whu.edu.cn/',
    desc: '考研报名、复试、推免系统的官方信息源。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'intl',
    title: '国际交流部',
    group: '就业深造',
    url: 'https://oir.whu.edu.cn/',
    desc: '交换生项目、暑期学校、国家公派留学。想出国的从大一开始盯这里。',
    needLogin: false,
    status: 'verified',
  },

  // ── 学院学校 ──────────────────────────────────────────────
  {
    id: 'esst',
    title: '地空学院官网',
    group: '学院学校',
    url: 'https://esst.whu.edu.cn/',
    desc: '学院通知、师资队伍、各系所介绍、就业信息、下载中心（各种表格在这里下）。',
    needLogin: false,
    status: 'verified',
  },
  {
    id: 'xgb',
    title: '学生工作部',
    group: '学院学校',
    url: 'https://xgbnew.whu.edu.cn/',
    desc: '奖助学金、勤工助学、心理健康、宿舍管理、征兵入伍。',
    tip: '校外访问会提示「请登录 VPN 访问」，校园网内或连学校 VPN 才能打开。',
    needLogin: false,
    status: 'verified',
  },
]

export const PORTAL_GROUPS: PortalLink['group'][] = [
  '教务学习',
  '创新创业',
  '生活服务',
  '党团组织',
  '就业深造',
  '学院学校',
]

export const LINK_MAP: Record<string, PortalLink> = Object.fromEntries(
  PORTAL_LINKS.map((l) => [l.id, l]),
)
