// Build mặt "bubble pop" (theme hồng, xanh, cam; có AOD) cho Mi Band 10.
// Chạy: tsx gen.mts <thư mục band10-toolkit> <thư mục tạm>
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { drawDigits } from './digits.mts'
import { DIGITS } from './glyphs.mts'
import { THEMES, type Theme } from './themes.mts'

const [toolkit, work] = process.argv.slice(2).map((dir) => path.resolve(dir))
const { textPath } = await import(`${toolkit}/builder/text.ts`)

const WHITE = '#F4EFE6'
const AOD_DIM = 0.55
const LOW_BATTERY = 20 // dưới mức này nan pin đổi sang màu tim
// Hàng chỉ số: tim và số pin cách hai mép bằng nhau (34px)
const STAT_WIDTH = 15 // bề ngang một chữ số
const HEART_X = 33
const BATTERY_RIGHT = 179
const BUILD_ID = '261224017' // ID tạm, merge.mts ghi ID thật
const CHARS = [...'0123456789']
const TIME_SLOTS = [
  { slot: 'hh', source: 'hourHigh', column: 0, row: 0, rotation: -9 },
  { slot: 'hl', source: 'hourLow', column: 1, row: 0, rotation: 9 },
  { slot: 'mh', source: 'minuteHigh', column: 0, row: 1, rotation: -4 },
  { slot: 'ml', source: 'minuteLow', column: 1, row: 1, rotation: 6 },
]
// Số giờ phút: phóng ngang/dọc so với khung nét 94x122, sát 2 mép ngang, nằm giữa ngày và hàng chỉ số
const SCALE_X = 1.22
const SCALE_Y = 1.4
const TIME_MARGIN = 2
const TIME_TOP = 100
const TIME_BOTTOM = 414
const PAD = 24 // lề tạm để đo nét, khung thật được cắt sát sau đó
const TAPS: { app: string; x: number; y: number; width: number; height: number }[] =
  JSON.parse(readFileSync(path.join(import.meta.dirname, 'taps.json'), 'utf8'))
const WEEKDAYS = ['chủ nhật', 'thứ hai', 'thứ ba', 'thứ tư', 'thứ năm', 'thứ sáu', 'thứ bảy']

const dim = (color: string, level: number) =>
  '#' + [1, 3, 5].map((at) => Math.trunc(parseInt(color.slice(at, at + 2), 16) * level).toString(16).padStart(2, '0')).join('').toUpperCase()
const assetPath = (name: string, kind = 'svg') => `assets/${name}.${kind}`
const image = (id: string, asset: string, x: number, y: number) => ({ id, type: 'image', asset, x, y })
const number = (id: string, source: string, digitSet: string, digits: number, x: number, y: number, { align = 'left', leadingZero = false } = {}) =>
  ({ id, type: 'number', source, digitSet, digits, align, spacing: 0, leadingZero, x, y })

class Face {
  project: string
  digitSets: Record<string, { digits: string[]; minus: string }> = {}

  constructor(project: string) {
    this.project = project
  }

  svg(name: string, width: number, height: number, body = '') {
    const file = path.join(this.project, assetPath(name))
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`)
    return assetPath(name)
  }

  label(name: string, width: number, height: number, baseline: number, value: string, size: number, color: string, weight = 700) {
    return this.svg(name, width, height, textPath(value, width / 2, baseline, { size, fill: color, anchor: 'middle', weight }))
  }

  digitSet(key: string, width: number, height: number, baseline: number, size: number, color: string) {
    const digits = CHARS.map((char) => this.label(`${key}/${char}`, width, height, baseline, char, size, color))
    this.digitSets[key] = { digits, minus: this.label(`${key}/minus`, width, height, baseline, '-', size, color) }
  }

  weekday(prefix: string, size: number, color: string) {
    const items = WEEKDAYS.map((text, day) => ({ value: day, asset: this.label(`${prefix}/${day}`, 180, 28, 20, text, size, color) }))
    return { id: prefix, type: 'image-list', source: 'weekday', fallback: 'floor', items, x: 16, y: 36 }
  }

  async timeDigits(prefix: string, colors: string[], isAod: boolean) {
    const widgets = []
    const canvas: [number, number] = [Math.round(94 * SCALE_X) + 2 * PAD, Math.round(122 * SCALE_Y) + 2 * PAD]
    for (const [index, { slot, source, column, row, rotation }] of TIME_SLOTS.entries()) {
      const color = colors[index]
      const style = isAod
        ? `fill="#000" stroke="${dim(color, 0.75)}" stroke-width="${(2.5 / SCALE_X).toFixed(2)}"`
        : `fill="${color}" stroke="#000" stroke-width="${(7 / SCALE_X).toFixed(2)}" paint-order="stroke"`
      const bodies = CHARS.map((char) => {
        const flip = char === '9' ? ' rotate(180 47 61)' : ''
        const shift = char === '1' ? 10 : 0 // nét số 1 hẹp, dịch vào giữa khung
        const transform = `translate(${PAD} ${PAD}) scale(${SCALE_X} ${SCALE_Y}) rotate(${rotation} 47 61) translate(${shift} 0)${flip}`
        return `<g transform="${transform}"><path d="${DIGITS[char]}" fill-rule="evenodd" stroke-linejoin="round" ${style}/></g>`
      })

      const key = `${prefix}${slot}`
      mkdirSync(path.join(this.project, 'assets', key), { recursive: true })
      const files = CHARS.map((char) => assetPath(`${key}/${char}`, 'png'))
      const { width, height } = await drawDigits(toolkit, canvas, bodies, files.map((file) => path.join(this.project, file)))
      this.digitSets[key] = { digits: files, minus: this.svg(`${key}/minus`, width, height) }
      const x = column === 0 ? TIME_MARGIN - 1 : 212 - TIME_MARGIN + 1 - width
      const y = row === 0 ? TIME_TOP - 1 : TIME_BOTTOM + 1 - height
      widgets.push(number(key, source, key, 1, x, y, { leadingZero: true }))
    }
    return widgets
  }
}

function dateWidgets(face: Face, prefix: string, color: string, cellWidth: number, size: number) {
  face.digitSet(`${prefix}date`, cellWidth, 24, 19, size, color)
  const dot = face.svg(`${prefix}dot`, 16, 24, `<circle cx="8" cy="12" r="2.6" fill="${color}"/>`)
  return [
    number(`${prefix}day`, 'day', `${prefix}date`, 2, 96, 65, { align: 'right', leadingZero: true }),
    image(`${prefix}dot`, dot, 98, 65),
    number(`${prefix}month`, 'month', `${prefix}date`, 2, 116, 65, { leadingZero: true }),
  ]
}

function batteryIcon(face: Face, percent: number, lowColor: string) {
  // nan quạt: 100% là hình tròn, quét theo chiều kim đồng hồ từ 12 giờ
  // số pin căn phải nên nan nằm lệch theo số chữ số, để luôn sát số
  const color = percent < LOW_BATTERY ? lowColor : WHITE
  const cx = 12 + (3 - String(percent).length) * STAT_WIDTH
  let body = ''
  if (percent === 100) {
    body = `<circle cx="${cx}" cy="12" r="11" fill="${color}"/>`
  } else if (percent) {
    const angle = (percent * 3.6 * Math.PI) / 180
    const x = (cx + 11 * Math.sin(angle)).toFixed(2)
    const y = (12 - 11 * Math.cos(angle)).toFixed(2)
    body = `<path d="M${cx} 12 V1 A11 11 0 ${+(percent > 50)} 1 ${x} ${y} Z" fill="${color}"/>`
  }
  return face.svg(`battery/${percent}`, 24 + 2 * STAT_WIDTH, 24, body)
}

async function normalWidgets(face: Face, theme: Theme) {
  face.digitSet('stat', STAT_WIDTH, 24, 19, 22, WHITE)
  const heart = face.svg('heart', 30, 26, `<path transform="translate(3 0)" d="M11 25 C-8 13 -3 1 5 1 C8 1 10 3 11 5 C12 3 14 1 17 1 C25 1 30 13 11 25Z" fill="${theme.heart}"/>`)
  const batteryLevels = Array.from({ length: 21 }, (_, step) => ({ value: step * 5, asset: batteryIcon(face, step * 5, theme.heart) }))
  return [
    ...(await face.timeDigits('', theme.digits, false)),
    face.weekday('weekday', 21, theme.digits[1]),
    ...dateWidgets(face, '', WHITE, 16, 23),
    image('heart', heart, HEART_X, 421),
    number('heart-rate', 'heartRate', 'stat', 3, HEART_X + 29, 422),
    { id: 'battery-icon', type: 'image-list', source: 'battery', fallback: 'floor', items: batteryLevels, x: BATTERY_RIGHT - 3 * STAT_WIDTH - 26, y: 422 },
    number('battery', 'battery', 'stat', 3, BATTERY_RIGHT, 422, { align: 'right' }),
    number('steps', 'steps', 'stat', 5, 106, 456, { align: 'center' }),
    image('steps-label', face.label('steps-label', 60, 20, 15, 'bước', 14, WHITE, 600), 76, 478),
    // ảnh trong suốt làm vùng bấm; merge.mts gắn lệnh mở app vào ảnh này
    ...TAPS.map(({ app, x, y, width, height }) => image(`tap-${app}`, face.svg(`tap-${app}`, width, height), x, y)),
  ]
}

// AOD dùng chung cho mọi màu (như file mẫu) nên chỉ dùng trắng ngà
async function aodWidgets(face: Face) {
  return [
    ...(await face.timeDigits('aod-', Array(4).fill(WHITE), true)),
    face.weekday('aod-weekday', 19, dim(WHITE, AOD_DIM)),
    ...dateWidgets(face, 'aod-', dim(WHITE, AOD_DIM), 14, 20),
  ]
}

const screen = (widgets: object[]) => ({ background: '#000000', widgets: widgets.map((widget, z) => ({ ...widget, z, allowOverlap: true })) })

async function build(key: string, theme: Theme) {
  const project = path.join(work, key)
  rmSync(project, { recursive: true, force: true })
  const face = new Face(project)
  const normal = screen(await normalWidgets(face, theme))
  const aod = { ...screen(await aodWidgets(face)), enabled: true }

  const output = `bubble-pop-${key}`
  const layout = { formatVersion: 1, canvas: { width: 212, height: 520, clip: 'pill' }, assets: { digitSets: face.digitSets }, normal, aod }
  const manifest = {
    formatVersion: 1, id: BUILD_ID, name: output, author: 'carterariane20', version: '2.0.0',
    device: 'xiaomi-smart-band-10', preview: 'generated', output, compiler: { target: 'native', imageCompression: true },
  }
  writeFileSync(path.join(project, 'layout.json'), JSON.stringify(layout))
  writeFileSync(path.join(project, 'manifest.json'), JSON.stringify(manifest))
  execFileSync(path.join(toolkit, 'node_modules/.bin/tsx'), [path.join(toolkit, 'cli/index.ts'), 'package', project], { cwd: toolkit, stdio: 'inherit' })
}

for (const [key, theme] of Object.entries(THEMES)) await build(key, theme)
