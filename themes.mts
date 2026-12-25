// Màu của từng theme, theo thứ tự trong bảng chọn trên vòng; theme đầu là mặc định.
// digits[0] là màu đại diện trong bảng chọn, digits[1] là màu chữ thứ trong tuần.
export type Theme = { digits: string[]; heart: string }

export const THEMES: Record<string, Theme> = {
  hong: { digits: ['#FF72B6', '#8EA9FF', '#F2D5FA', '#D690F5'], heart: '#FF6B6B' },
  xanh: { digits: ['#1F6BFF', '#22C3E6', '#D6E8FA', '#3F86B8'], heart: '#FF5A4F' },
  cam: { digits: ['#FF7A1A', '#FFC63D', '#FFF0C9', '#F2603B'], heart: '#FF5A4F' },
}
