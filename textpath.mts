// Đổi chữ thành path bằng font Inter của band10-toolkit (đủ dấu tiếng Việt). argv[2] = đường dẫn text.ts
import { readFileSync } from 'node:fs'
const { textPath } = await import(process.argv[2])
type Label = { s: string; x: number; y: number; size: number; fill: string; weight: number; anchor: string }
const labels: Label[] = JSON.parse(readFileSync(0, 'utf8'))
process.stdout.write(JSON.stringify(labels.map(({ s, x, y, ...style }) => textPath(s, x, y, style))))
