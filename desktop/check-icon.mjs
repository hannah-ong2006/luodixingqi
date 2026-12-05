/** 从 exe 里把图标拆出来核对（打包后自检用） */
import fs from 'node:fs'
import { NtExecutable, NtExecutableResource, Resource } from 'resedit'

const [src, outDir] = process.argv.slice(2)
const exe = NtExecutable.from(fs.readFileSync(src), { ignoreCert: true })
const res = NtExecutableResource.from(exe)
const groups = Resource.IconGroupEntry.fromEntries(res.entries)
fs.mkdirSync(outDir, { recursive: true })
for (const g of groups) {
  const items = g.getIconItemsFromEntries(res.entries)
  console.log(`组 ${g.id}/${g.lang}：${items.length} 个`)
  for (const it of items) {
    const w = it.width || 256
    const h = it.height || 256
    if (it.isRaw()) {
      fs.writeFileSync(`${outDir}/g${g.id}_${g.lang}_${w}.png`, Buffer.from(it.bin))
      console.log('   ', w + 'x' + h, 'PNG', Buffer.from(it.bin).length)
    } else {
      console.log('   ', w + 'x' + h, 'BMP（未导出）')
    }
  }
}
