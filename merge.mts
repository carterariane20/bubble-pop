// Gộp các file .bin một màu thành 1 mặt đổi được màu + AOD dùng chung
// Chạy sau gen.py: tsx merge.mts <thư mục tạm>
// Bố cục đọc từ một mặt Band 10 đổi màu được: bảng màu sau header chính, mỗi ảnh có một
// định nghĩa cho từng màu (byte +2 = thứ tự màu << 3), khối tên của mặt chính liệt kê các màu.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const MAIN_HEADER = 0xa8
const FACE_HEADER = 0x58
const NAME_BLOCK = 0x48
const DEFINITION_SIZE = 16
const SECTIONS = [0x08, 0x10, 0x18, 0x20, 0x28, 0x30, 0x38, 0x40, 0x48, 0x50]
const PREVIEW_FIELD = 0x04 // trong face header
const FACE_FLAG = 0x80000000
const AOD_FLAG = 1
const ELEMENT = 0
const IMAGE = 2
const IMAGE_LIST = 3
const WIDGET = 7
const JUMP = 9
const JUMP_SIZE = 56 // tên app @0, mã @40, ảnh @48, rộng @52, cao @54
const ELEMENT_SIZE = 16 // tham chiếu @0, x @4, y @6
const NUMBER_CLASS = 0x10 // 4 bit cao ở byte 3 của widget
const LAYOUT_FLAGS = 6 // tại 0x1E, giống file mẫu
const COLOR_SHIFT = 3
// màu hiện trong bảng chọn, theo thứ tự; theme đầu là mặc định
const THEMES = { hong: 0xff72b6, xanh: 0x1f6bff, cam: 0xff7a1a }
const COLORS = Object.values(THEMES)

const work = path.resolve(process.argv[2])
const [first, ...others] = Object.keys(THEMES).map((theme) => readFileSync(path.join(work, theme, `dist/bubble-pop-${theme}.bin`)))

type Definition = { type: number; index: number; data: Buffer; entry: Buffer }
type Tap = { app: string; code: string; x: number; y: number; width: number; height: number }
const taps: Tap[] = JSON.parse(readFileSync(path.join(import.meta.dirname, 'taps.json'), 'utf8'))

function newDefinition(type: number, index: number, data: Buffer): Definition {
  const entry = Buffer.alloc(DEFINITION_SIZE)
  entry.writeUInt16LE(index, 0)
  entry[3] = type
  entry.writeUInt32LE(data.length, 12)
  return { type, index, data, entry }
}

// Vùng bấm: bản ghi lệnh (mã app + ảnh trong suốt) và một element đặt nó lên màn hình.
// Bố cục theo calinhoria/watchface-designer.
function addTaps(sections: Definition[][]) {
  for (const [index, tap] of taps.entries()) {
    const hit = sections[ELEMENT].find(({ data }) => data[3] === IMAGE && data.readInt16LE(4) === tap.x && data.readInt16LE(6) === tap.y)
    if (!hit) throw new Error(`Không thấy ảnh vùng bấm của ${tap.app}`)
    const record = Buffer.alloc(JUMP_SIZE)
    record.write(tap.app, 0, 'ascii')
    record.write(tap.code, 40, 'hex')
    record.writeUIntLE(hit.data.readUIntLE(0, 3), 48, 3)
    record[51] = IMAGE
    record.writeUInt16LE(tap.width, 52)
    record.writeUInt16LE(tap.height, 54)
    sections[JUMP].push(newDefinition(JUMP, index, record))

    const element = Buffer.alloc(ELEMENT_SIZE)
    element.writeUIntLE(index, 0, 3)
    element[3] = JUMP
    element.writeInt16LE(tap.x, 4)
    element.writeInt16LE(tap.y, 6)
    sections[ELEMENT].push(newDefinition(ELEMENT, sections[ELEMENT].length, element))
  }
}

function readFace(source: Buffer, position: number) {
  const at = MAIN_HEADER + position * FACE_HEADER
  const header = Buffer.from(source.subarray(at, at + FACE_HEADER))
  const sections = SECTIONS.map((section) => {
    const table = header.readUInt32LE(section + 4)
    return Array.from({ length: header.readUInt32LE(section) }, (_, item): Definition => {
      const entry = Buffer.from(source.subarray(table + item * DEFINITION_SIZE, table + (item + 1) * DEFINITION_SIZE))
      const offset = entry.readUInt32LE(8)
      const data = Buffer.from(source.subarray(offset, offset + entry.readUInt32LE(12)))
      return { type: entry[3], index: entry.readUInt16LE(0), data, entry }
    })
  })
  const previewAt = header.readUInt32LE(PREVIEW_FIELD)
  const preview = previewAt ? source.subarray(previewAt, previewAt + 12 + source.readUInt32LE(previewAt + 8)) : Buffer.alloc(0)
  return { header, sections, preview }
}

const isImage = ({ type }: Definition) => type === IMAGE || type === IMAGE_LIST
const main = readFace(first, 0)
const variantFaces = others.map((source) => readFace(source, 0))
const aod = readFace(first, 1)

// AOD đánh số tài nguyên nối tiếp mặt chính, rồi sửa mọi chỗ tham chiếu
const counts = new Map<number, number>()
for (const { type } of main.sections.flat()) counts.set(type, (counts.get(type) ?? 0) + 1)
const rebase = (data: Buffer, field: number) => data.writeUIntLE(data.readUIntLE(field, 3) + (counts.get(data[field + 3]) ?? 0), field, 3)
for (const { type, index, data, entry } of aod.sections.flat()) {
  if (type === ELEMENT) rebase(data, 0)
  if (type === WIDGET) {
    const isNumber = (data[3] & 0xf0) === NUMBER_CLASS
    // byte 11 và 19 là loại của tài nguyên được trỏ tới ở offset 8 và 16
    if (data[11] === IMAGE_LIST) rebase(data, 8)
    if (isNumber && data[19] === IMAGE) rebase(data, 16)
  }
  if (type !== ELEMENT) entry.writeUInt16LE(index + (counts.get(type) ?? 0), 0)
}

// Mỗi ảnh của mặt chính thêm một bản cho từng màu còn lại, cùng số thứ tự
main.sections = main.sections.map((definitions, order) => {
  if (!definitions.some(isImage)) return definitions
  const variants = variantFaces.flatMap((face, other) => face.sections[order].map((definition) => {
    definition.entry[2] = (other + 1) << COLOR_SHIFT
    return definition
  }))
  return [...definitions, ...variants]
})

addTaps(main.sections)

const faces = [
  { ...main, name: 'bubble pop', colors: [...COLORS.keys()], flags: COLORS.length << 2 },
  { ...aod, name: 'AOD', colors: [] as number[], flags: AOD_FLAG },
]

// Thứ tự trong file: mọi bảng định nghĩa, mọi thuộc tính, rồi ảnh của từng mặt
const headerSize = faces.reduce((total, face) => total + FACE_HEADER + NAME_BLOCK + face.colors.length * 4, 0)
let cursor = MAIN_HEADER + COLORS.length * 4 + headerSize
const body: Buffer[] = []
const placed = new Map<string, number>() // ảnh giống nhau giữa các màu chỉ lưu một lần
const append = (block: Buffer) => {
  const offset = cursor
  body.push(block)
  cursor += block.length
  return offset
}
const place = ({ data, entry }: Definition) => {
  const key = data.toString('base64')
  const offset = placed.get(key) ?? append(data)
  placed.set(key, offset)
  entry.writeUInt32LE(offset, 8)
}

const tables: { offset: number; definitions: Definition[] }[] = []
for (const face of faces) {
  for (const [order, section] of SECTIONS.entries()) {
    const definitions = face.sections[order]
    face.header.writeUInt32LE(definitions.length, section)
    face.header.writeUInt32LE(cursor, section + 4)
    tables.push({ offset: cursor, definitions })
    for (const definition of definitions) append(definition.entry)
  }
}
for (const face of faces) face.sections.flat().filter((definition) => !isImage(definition)).forEach(place)
for (const face of faces) {
  face.header.writeUInt32LE(face.preview.length ? append(face.preview) : 0, PREVIEW_FIELD)
  face.sections.flat().filter(isImage).forEach(place)
}

const words = (values: number[]) => Buffer.from(new Uint32Array(values).buffer)
const headers = faces.flatMap((face) => {
  face.header.writeUInt32LE(FACE_FLAG, 0)
  const nameBlock = Buffer.alloc(NAME_BLOCK)
  nameBlock.write(face.name, 0, 0x40, 'utf8')
  nameBlock.writeUInt32LE(face.flags, 0x44)
  return [face.header, nameBlock, words(face.colors)]
})

const top = Buffer.from(first.subarray(0, MAIN_HEADER))
top.writeUInt16LE(1, 0x06)
top.writeUInt16LE(1, 0x16) // file mẫu có bảng màu đặt 1
top.writeUInt32LE(COLORS.length, 0x18)
top.writeUInt16LE(faces.length, 0x1c)
top.writeUInt16LE(LAYOUT_FLAGS, 0x1e)
top.writeUInt32LE(faces[0].header.readUInt32LE(PREVIEW_FIELD), 0x20)
top.fill(0, 0x28, 0x31).write('261225042', 0x28, 'ascii')
top.fill(0, 0x68, MAIN_HEADER).write('bubble pop', 0x68, 'utf8')

const output = Buffer.concat([top, words(COLORS), ...headers, ...body])
// offset dữ liệu chỉ biết sau khi xếp chỗ, nên chép lại các bảng định nghĩa đã cập nhật
for (const { offset, definitions } of tables) {
  definitions.forEach((definition, item) => definition.entry.copy(output, offset + item * DEFINITION_SIZE))
}
writeFileSync(path.join(import.meta.dirname, 'bubble-pop.bin'), output)
