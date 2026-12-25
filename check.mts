// Test bubble-pop.bin và ảnh asset. Chạy sau gen.mts + merge.mts:
//   tsx check.mts <thư mục band10-toolkit> <thư mục tạm> [file mẫu đổi màu được]
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { THEMES } from './themes.mts'

const [toolkit, work] = process.argv.slice(2, 4).map((dir) => path.resolve(dir))
const sample = process.argv[4]
const sharp = createRequire(`${toolkit}/package.json`)('sharp')
const SECTIONS = [0x08, 0x10, 0x18, 0x20, 0x28, 0x30, 0x38, 0x40, 0x48, 0x50]

// Đọc theo bố cục của file thật; file một-style do toolkit tạo thì không có khối tên
function read(file: string, hasNames = true) {
  const bytes = readFileSync(file)
  const u32 = (at: number) => bytes.readUInt32LE(at)
  const colors = u32(0x18)
  let position = 0xa8 + colors * 4
  const faces = Array.from({ length: bytes.readUInt16LE(0x1c) }, () => {
    const header = position
    const flags = hasNames ? u32(header + 0x9c) : 0
    position += 0x58 + (hasNames ? 0x48 + (flags >> 2) * 4 : 0)
    const definitions = SECTIONS.flatMap((section) => Array.from({ length: u32(header + section) }, (_, item) => {
      const at = u32(header + section + 4) + item * 16
      const data = bytes.subarray(u32(at + 8), u32(at + 8) + u32(at + 12))
      return { index: bytes.readUInt16LE(at), color: bytes[at + 2] >> 3, type: bytes[at + 3], data }
    }))
    return { flags, definitions }
  })
  return { colors, faces }
}

// Ảnh mà từng element trỏ tới khi chọn màu `color` (ảnh không có bản màu thì dùng màu 0)
function images(face: ReturnType<typeof read>['faces'][number], color: number) {
  const find = (type: number, index: number) => {
    const matches = face.definitions.filter((item) => item.type === type && item.index === index)
    const match = matches.find((item) => item.color === color) ?? matches[0]
    assert.ok(match, `thiếu tài nguyên ${type}:${index}`)
    return match.data
  }
  // element vùng bấm (loại 9) được test riêng bên dưới
  return face.definitions.filter((item) => item.type === 0 && item.data[3] !== 9).map(({ data }) => {
    const x = data.readInt16LE(4)
    const y = data.readInt16LE(6)
    if (data[3] !== 7) return [x, y, find(data[3], data.readUIntLE(0, 3))]
    const widget = find(7, data.readUIntLE(0, 3))
    // chỉ widget số và image-list có ảnh ở offset 8
    const list = widget[11] === 3 ? find(3, widget.readUIntLE(8, 3)) : null
    const unit = (widget[3] & 0xf0) === 0x10 && widget[19] === 2 ? find(2, widget.readUIntLE(16, 3)) : null
    return [x, y, list, unit]
  })
}

// Bộ đọc phải hiểu đúng file thật trước khi dùng để chấm file của mình
if (sample) {
  const real = read(sample)
  assert.equal(real.colors, 4)
  assert.deepEqual(real.faces.map((face) => face.flags), [16, 1, 16, 16, 16, 16])
  assert.ok(real.faces[0].definitions.some((item) => item.color === 3))
}

const merged = read(path.join(import.meta.dirname, 'bubble-pop.bin'))
const themeNames = Object.keys(THEMES)
const sources = themeNames.map((theme) => read(path.join(work, theme, `dist/bubble-pop-${theme}.bin`), false))

assert.equal(merged.colors, themeNames.length)
assert.deepEqual(merged.faces.map((face) => face.flags), [themeNames.length << 2, 1])
for (const [color, theme] of themeNames.entries()) {
  assert.deepEqual(images(merged.faces[0], color), images(sources[color].faces[0], 0), `màu ${theme} sai`)
}
assert.equal(new Set(themeNames.map((_, color) => JSON.stringify(images(merged.faces[0], color)))).size, themeNames.length)
assert.deepEqual(images(merged.faces[1], 0), images(sources[0].faces[1], 0), 'AOD sai')

// Mỗi vùng bấm: element trỏ tới lệnh, lệnh có đúng mã app và một ảnh trong suốt đúng cỡ
const { definitions } = merged.faces[0]
const findData = (type: number, index: number) => definitions.find((item) => item.type === type && item.index === index)!.data
const zones = definitions.filter((item) => item.type === 0 && item.data[3] === 9).map(({ data }) => {
  const record = findData(9, data.readUIntLE(0, 3))
  const image = findData(record[51], record.readUIntLE(48, 3))
  assert.deepEqual([image.readUInt16LE(4), image.readUInt16LE(6)], [record.readUInt16LE(52), record.readUInt16LE(54)])
  return [record.toString('ascii', 0, 15).replace(/\0+$/, ''), record.toString('hex', 40, 44), data.readInt16LE(4), data.readInt16LE(6)]
})
assert.deepEqual(zones, [['heartrate', '01005310', 30, 416], ['calendar', '01005304', 36, 36]])
assert.equal(merged.faces[1].definitions.filter((item) => item.type === 9).length, 0, 'AOD không có vùng bấm')

// Ảnh phải lưu dạng bảng màu (1 byte/pixel); lưu RGBA 4 byte/pixel làm file nặng gấp mấy lần
const notIndexed = merged.faces.flatMap((face) => face.definitions.filter((item) => (item.type === 2 || item.type === 3) && item.data[0] !== 0x10))
assert.equal(notIndexed.length, 0, `${notIndexed.length} ảnh chưa lưu dạng bảng màu`)

// Kích thước và các pixel có nét của một ảnh
async function readInk(file: string) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const points: number[][] = []
  for (let pixel = 0; pixel < info.width * info.height; pixel++) {
    if (data[pixel * 4 + 3] > 40) points.push([pixel % info.width, Math.floor(pixel / info.width)])
  }
  return { points, width: info.width as number, height: info.height as number }
}
const inkCache = new Map<string, ReturnType<typeof readInk>>()
function ink(file: string) {
  if (!inkCache.has(file)) inkCache.set(file, readInk(file))
  return inkCache.get(file)!
}

// Ảnh có nét chạm mép khung nghĩa là hình bị cắt
const clipped: string[] = []
for (const theme of themeNames) {
  for (const folder of ['assets-normal', 'assets-aod']) {
    const directory = path.join(work, theme, 'build', folder)
    for (const name of readdirSync(directory)) {
      const { points, width, height } = await ink(path.join(directory, name))
      if (points.some(([x, y]) => x === 0 || y === 0 || x === width - 1 || y === height - 1)) clipped.push(`${theme}/${folder}/${name}`)
    }
  }
}
assert.deepEqual(clipped, [], 'có ảnh bị cắt mép')

// Không nét nào được lẹm viền màn hình viên thuốc (212x520, bán kính 106, chừa 1px),
// với mọi chữ số ở mọi vị trí và mọi độ dài của số
// khoảng cách tâm pixel tới trục giữa của viên thuốc
const isOutside = (x: number, y: number) => Math.hypot(x + 0.5 - 106, y + 0.5 - Math.min(Math.max(y + 0.5, 106), 414)) > 105

const outside = new Set<string>()
const project = path.join(work, themeNames[0])
const { assets, normal, aod } = JSON.parse(readFileSync(path.join(project, 'layout.json'), 'utf8'))
for (const [mode, { widgets }] of Object.entries({ normal, aod }) as [string, any][]) {
  for (const widget of widgets) {
    const placements: [string, number][] = []
    if (widget.type === 'number') {
      const { digits } = assets.digitSets[widget.digitSet]
      const { width } = await ink(path.join(project, digits[0]))
      const shortest = widget.leadingZero ? widget.digits : 1
      for (let length = shortest; length <= widget.digits; length++) {
        const shift = { left: 0, center: (length * width) / 2, right: length * width }[widget.align as 'left' | 'center' | 'right']
        for (let position = 0; position < length; position++) {
          for (const digit of digits) placements.push([digit, widget.x - shift + position * width])
        }
      }
    } else {
      const files: string[] = widget.items?.map((item: any) => item.asset) ?? [widget.asset]
      for (const file of files) placements.push([file, widget.x])
    }
    for (const [file, left] of placements) {
      const { points } = await ink(path.join(project, file))
      if (points.some(([x, y]) => isOutside(Math.floor(left) + x, widget.y + y))) outside.add(`${mode}/${widget.id}`)
    }
  }
}
assert.deepEqual([...outside], [], 'số hoặc hình lẹm viền màn hình')

// Nan pin lúc 100 lấn sang trái nhiều nhất, không được đè số nhịp tim 3 chữ số
const findWidget = (id: string) => normal.widgets.find((widget: any) => widget.id === id)
const inkColumns = async (file: string) => (await ink(path.join(project, file))).points.map(([x]) => x)
const heartRate = findWidget('heart-rate')
const batteryIcon = findWidget('battery-icon')
const { digits } = assets.digitSets[heartRate.digitSet]
const { width: digitWidth } = await ink(path.join(project, digits[0]))
const digitColumns = (await Promise.all<number[]>(digits.map(inkColumns))).flat()
const heartRight = heartRate.x + 2 * digitWidth + Math.max(...digitColumns)
const pieLeft = batteryIcon.x + Math.min(...await inkColumns(batteryIcon.items.at(-1).asset))
assert.ok(heartRight < pieLeft, 'nan pin đè số nhịp tim')
console.log('PASS')
