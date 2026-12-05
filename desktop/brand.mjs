/**
 * 给 exe 换图标和属性（必须在 postject 注入之前跑：注入后资源段被改，再改会弄坏）。
 * 用法: node desktop/brand.mjs 进.exe 出.exe build/icon.ico
 */
import fs from 'node:fs'
import { NtExecutable, NtExecutableResource, Resource, Data } from 'resedit'

const [src, dst, icoPath] = process.argv.slice(2)

const data = fs.readFileSync(src)
const exe = NtExecutable.from(data, { ignoreCert: true })
const res = NtExecutableResource.from(exe)

// 版本信息：资源管理器里看到的「详细信息」
const vers = Resource.VersionInfo.fromEntries(res.entries)
if (vers.length) {
  const strings = {
    ProductName: '珞地星启',
    FileDescription: '珞地星启 · 地空学生指南',
    CompanyName: '武汉大学地球与空间科学技术学院',
    FileVersion: '1.0.0',
    ProductVersion: '1.0.0',
    LegalCopyright: '内容依据学院公开资料整理',
    OriginalFilename: '珞地星启.exe',
    InternalName: 'ljsq',
  }
  // 资源管理器按 1033 那一份显示，所以每种语言都写一遍，只写 2052 会被盖住
  const langs = vers[0].getAllLanguagesForStringValues()
  for (const lang of langs.length ? langs : [{ lang: 1033, codepage: 1200 }]) {
    vers[0].setStringValues(lang, strings)
  }
  vers[0].outputToResourceEntries(res.entries)
}

// 图标：Node 自带的图标组是 1033，系统按语言挑一份，
// 所以已有的每个组（每种语言）都要换，只换 2052 的话英文系统还是 Node 的图标
if (icoPath && fs.existsSync(icoPath)) {
  const iconFile = Data.IconFile.from(fs.readFileSync(icoPath))
  const icons = iconFile.icons.map((i) => i.data)
  const groups = Resource.IconGroupEntry.fromEntries(res.entries).map((g) => ({ id: g.id, lang: g.lang }))
  for (const g of groups.length ? groups : [{ id: 1, lang: 2052 }]) {
    Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, icons)
  }
  console.log('换了图标的组：', groups.map((g) => `${g.id}/${g.lang}`).join(', ') || '1/2052（新建）')
}

res.outputResource(exe)
fs.writeFileSync(dst, Buffer.from(exe.generate()))
console.log('换好图标和属性：', dst, fs.statSync(dst).size)
