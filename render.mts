// Vẽ các màu và AOD từ project nguồn vào final-preview.png (check.mts bảo đảm bubble-pop.bin khớp nguồn)
// Chạy: tsx render.mts <thư mục band10-toolkit> <thư mục tạm>
import { createRequire } from 'node:module'
import path from 'node:path'

import { THEMES } from './themes.mts'

const [toolkit, work] = process.argv.slice(2).map((dir) => path.resolve(dir))
const { buildProject } = await import(`${toolkit}/builder/index.ts`)
const { renderThemeSvg } = await import(`${toolkit}/builder/render.ts`)
const { DEFAULT_SIMULATION } = await import(`${toolkit}/core/simulator.ts`)
const sharp = createRequire(`${toolkit}/package.json`)('sharp')

const state = { ...DEFAULT_SIMULATION, dateTime: '2026-12-24T17:50:00', heartRate: 72, steps: 3482 }
// mỗi màu một mức pin: hình tròn đầy, gần nửa, và đỏ
const BATTERY_SAMPLES = [100, 49, 15]
const screens = []
// các màu rồi AOD dùng chung
const themeNames = Object.keys(THEMES)
const modes = [...themeNames.map((name) => [name, 'normal']), [themeNames[0], 'aod']]
for (const [index, [theme, mode]] of modes.entries()) {
  const { project, normalAssets, aodAssets } = await buildProject(path.join(work, theme))
  const svg = await renderThemeSvg(project, project.layout[mode], mode === 'aod' ? aodAssets : normalAssets, { ...state, battery: BATTERY_SAMPLES[index] ?? 49 })
  const input = await sharp(Buffer.from(svg), { density: 144 }).png().toBuffer()
  screens.push({ input, left: 16 + screens.length * 448, top: 16 })
}
await sharp({ create: { width: 16 + screens.length * 448, height: 1072, channels: 4, background: '#3A3D42' } })
  .composite(screens)
  .png()
  .toFile(path.join(import.meta.dirname, 'final-preview.png'))
