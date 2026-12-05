/**
 * 常用 QQ 群与公众号。
 * 群号来自用户提供的截图（问题/微信图片_20261129200000_419_3.jpg）；
 * 公众号清单来自用户提供的 信息.docx。两者的用途都按用户给的原名照抄，没有推断。
 */

export interface QqGroup {
  no: string
  name: string
  use: string
}

export const QQ_GROUPS: QqGroup[] = [
  { no: '760628769', name: '文理学部跳蚤市场', use: '毕业季、换季时买卖二手物品' },
  { no: '1031741237', name: '二手书群', use: '买教材、卖用过的书' },
  { no: '730283593', name: '地空往年期末供应', use: '往年期末复习资料' },
  { no: '1016173734', name: '地空志愿者', use: '学院志愿活动通知' },
]

export const CHANNELS: { name: string; use?: string }[] = [
  { name: '武汉大学后勤总部' },
  { name: '武大体育', use: '预约体测' },
  { name: '武汉大学医院', use: '预约门诊' },
  { name: '武汉大学图书馆' },
  { name: '武汉大学学生会' },
  { name: '武汉大学全心权益' },
  { name: '武大就业' },
  { name: '武大实习与职业发展' },
  { name: '武大英语' },
  { name: '考研竞赛数学', use: '高数' },
  { name: 'WHU自强淘课啦' },
  { name: 'WHU地空青年' },
  { name: '武大地空' },
  { name: '武汉大学' },
]
