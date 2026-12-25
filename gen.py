# Build mặt "bubble pop" (theme hồng, xanh, cam; có AOD) cho Mi Band 10.
# Chạy: python3 gen.py <thư mục band10-toolkit> <thư mục tạm>
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

from glyphs import DIGITS

TOOLKIT, WORK = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
HERE = Path(__file__).resolve().parent
TSX = TOOLKIT / 'node_modules/.bin/tsx'

WHITE = '#F4EFE6'
AOD_DIM = 0.55
LOW_BATTERY = 20  # dưới mức này nan pin đổi sang màu tim
# Hàng chỉ số: tim và số pin cách hai mép bằng nhau (34px)
STAT_WIDTH = 15  # bề ngang một chữ số
HEART_X, BATTERY_RIGHT = 33, 179
CHARS = '0123456789'
BUILD_ID = '261224017'  # ID tạm, merge.mts ghi ID thật
# digits[1] cũng là màu chữ thứ trong tuần
THEMES = {
    'hong': dict(digits=['#FF72B6', '#8EA9FF', '#F2D5FA', '#D690F5'], heart='#FF6B6B'),
    'xanh': dict(digits=['#1F6BFF', '#22C3E6', '#D6E8FA', '#3F86B8'], heart='#FF5A4F'),
    'cam': dict(digits=['#FF7A1A', '#FFC63D', '#FFF0C9', '#F2603B'], heart='#FF5A4F'),
}
# (tên, nguồn dữ liệu, cột, hàng, độ nghiêng)
TIME_SLOTS = [('hh', 'hourHigh', 0, 0, -9), ('hl', 'hourLow', 1, 0, 9), ('mh', 'minuteHigh', 0, 1, -4), ('ml', 'minuteLow', 1, 1, 6)]
# Số giờ phút: phóng ngang/dọc so với khung nét 94x122, sát 2 mép ngang, nằm giữa ngày và hàng chỉ số
SCALE_X, SCALE_Y = 1.22, 1.4
TIME_MARGIN, TIME_TOP, TIME_BOTTOM = 2, 100, 414
PAD = 24  # lề tạm để đo nét, khung thật được cắt sát sau đó
TAPS = json.loads((HERE / 'taps.json').read_text())
WEEKDAYS = ['chủ nhật', 'thứ hai', 'thứ ba', 'thứ tư', 'thứ năm', 'thứ sáu', 'thứ bảy']


def dim(color, level):
    return '#' + ''.join(f'{int(int(color[i:i + 2], 16) * level):02X}' for i in (1, 3, 5))


def text_paths(requests):
    result = subprocess.run([TSX, HERE / 'textpath.mts', TOOLKIT / 'builder/text.ts'],
                            input=json.dumps(requests), capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


def draw_digits(bodies, files, canvas):
    result = subprocess.run([TSX, HERE / 'digits.mts', TOOLKIT], input=json.dumps(dict(canvas=canvas, bodies=bodies, files=files)),
                            capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


def asset_path(name, kind='svg'):
    return f'assets/{name}.{kind}'


class Face:
    def __init__(self, project):
        self.project = project
        self.digit_sets = {}
        self.pending_text = []  # (đường dẫn, rộng, cao, yêu cầu chữ)

    def svg(self, name, width, height, body=''):
        path = self.project / asset_path(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">{body}</svg>')
        return asset_path(name)

    def label(self, name, width, height, baseline, value, size, color, weight=700):
        request = dict(s=value, x=width / 2, y=baseline, size=size, fill=color, anchor='middle', weight=weight)
        self.pending_text.append((name, width, height, request))
        return asset_path(name)

    def digit_set(self, key, width, height, baseline, size, color):
        digits = [self.label(f'{key}/{char}', width, height, baseline, char, size, color) for char in CHARS]
        self.digit_sets[key] = dict(digits=digits, minus=self.label(f'{key}/minus', width, height, baseline, '-', size, color))

    def weekday(self, prefix, size, color):
        items = [dict(value=day, asset=self.label(f'{prefix}/{day}', 180, 28, 20, text, size, color)) for day, text in enumerate(WEEKDAYS)]
        return dict(id=prefix, type='image-list', source='weekday', fallback='floor', items=items, x=16, y=36)

    def time_digits(self, prefix, colors, is_aod):
        widgets = []
        canvas = (round(94 * SCALE_X) + 2 * PAD, round(122 * SCALE_Y) + 2 * PAD)
        for (slot, source, column, row, rotation), color in zip(TIME_SLOTS, colors):
            if is_aod:
                style = f'fill="#000" stroke="{dim(color, 0.75)}" stroke-width="{2.5 / SCALE_X:.2f}"'
            else:
                style = f'fill="{color}" stroke="#000" stroke-width="{7 / SCALE_X:.2f}" paint-order="stroke"'
            bodies = []
            for char in CHARS:
                flip = ' rotate(180 47 61)' if char == '9' else ''
                shift = 10 if char == '1' else 0  # nét số 1 hẹp, dịch vào giữa khung
                transform = f'translate({PAD} {PAD}) scale({SCALE_X} {SCALE_Y}) rotate({rotation} 47 61) translate({shift} 0){flip}'
                bodies.append(f'<g transform="{transform}"><path d="{DIGITS[char]}" fill-rule="evenodd" stroke-linejoin="round" {style}/></g>')

            key = f'{prefix}{slot}'
            (self.project / 'assets' / key).mkdir(parents=True, exist_ok=True)
            files = [asset_path(f'{key}/{char}', 'png') for char in CHARS]
            size = draw_digits(bodies, [str(self.project / file) for file in files], canvas)
            width, height = size['width'], size['height']
            self.digit_sets[key] = dict(digits=files, minus=self.svg(f'{key}/minus', width, height))
            x = TIME_MARGIN - 1 if column == 0 else 212 - TIME_MARGIN + 1 - width
            y = TIME_TOP - 1 if row == 0 else TIME_BOTTOM + 1 - height
            widgets.append(number(key, source, key, 1, x, y, leading_zero=True))
        return widgets

    def write_text(self):
        paths = text_paths([request for *_, request in self.pending_text])
        for (name, width, height, _), path in zip(self.pending_text, paths):
            self.svg(name, width, height, path)


def number(widget_id, source, digit_set, digits, x, y, align='left', leading_zero=False):
    return dict(id=widget_id, type='number', source=source, digitSet=digit_set, digits=digits,
                align=align, spacing=0, leadingZero=leading_zero, x=x, y=y)


def image(widget_id, asset, x, y):
    return dict(id=widget_id, type='image', asset=asset, x=x, y=y)


def date_widgets(face, prefix, color, cell_width, size):
    face.digit_set(f'{prefix}date', cell_width, 24, 19, size, color)
    dot = face.svg(f'{prefix}dot', 16, 24, f'<circle cx="8" cy="12" r="2.6" fill="{color}"/>')
    return [
        number(f'{prefix}day', 'day', f'{prefix}date', 2, 96, 65, 'right', leading_zero=True),
        image(f'{prefix}dot', dot, 98, 65),
        number(f'{prefix}month', 'month', f'{prefix}date', 2, 116, 65, 'left', leading_zero=True),
    ]


def battery_icon(face, percent, low_color):
    # nan quạt: 100% là hình tròn, quét theo chiều kim đồng hồ từ 12 giờ
    # số pin căn phải nên nan nằm lệch theo số chữ số, để luôn sát số
    color = low_color if percent < LOW_BATTERY else WHITE
    cx = 12 + (3 - len(str(percent))) * STAT_WIDTH
    body = ''
    if percent == 100:
        body = f'<circle cx="{cx}" cy="12" r="11" fill="{color}"/>'
    elif percent:
        angle = math.radians(percent * 3.6)
        x, y = cx + 11 * math.sin(angle), 12 - 11 * math.cos(angle)
        body = f'<path d="M{cx} 12 V1 A11 11 0 {int(percent > 50)} 1 {x:.2f} {y:.2f} Z" fill="{color}"/>'
    return face.svg(f'battery/{percent}', 24 + 2 * STAT_WIDTH, 24, body)


def normal_widgets(face, theme):
    face.digit_set('stat', STAT_WIDTH, 24, 19, 22, WHITE)
    heart = face.svg('heart', 30, 26, f'<path transform="translate(3 0)" d="M11 25 C-8 13 -3 1 5 1 C8 1 10 3 11 5 C12 3 14 1 17 1 C25 1 30 13 11 25Z" fill="{theme["heart"]}"/>')
    battery_levels = [dict(value=percent, asset=battery_icon(face, percent, theme['heart'])) for percent in range(0, 101, 5)]
    return [
        *face.time_digits('', theme['digits'], is_aod=False),
        face.weekday('weekday', 21, theme['digits'][1]),
        *date_widgets(face, '', WHITE, 16, 23),
        image('heart', heart, HEART_X, 421),
        number('heart-rate', 'heartRate', 'stat', 3, HEART_X + 29, 422),
        dict(id='battery-icon', type='image-list', source='battery', fallback='floor', items=battery_levels, x=BATTERY_RIGHT - 3 * STAT_WIDTH - 26, y=422),
        number('battery', 'battery', 'stat', 3, BATTERY_RIGHT, 422, 'right'),
        number('steps', 'steps', 'stat', 5, 106, 456, 'center'),
        image('steps-label', face.label('steps-label', 60, 20, 15, 'bước', 14, WHITE, weight=600), 76, 478),
        *tap_areas(face),
    ]


def tap_areas(face):
    # ảnh trong suốt làm vùng bấm; merge.mts gắn lệnh mở app vào ảnh này
    areas = []
    for tap in TAPS:
        name = f"tap-{tap['app']}"
        areas.append(image(name, face.svg(name, tap['width'], tap['height']), tap['x'], tap['y']))
    return areas


def aod_widgets(face):
    # AOD dùng chung cho mọi màu (như file mẫu) nên chỉ dùng trắng ngà
    return [
        *face.time_digits('aod-', [WHITE] * 4, is_aod=True),
        face.weekday('aod-weekday', 19, dim(WHITE, AOD_DIM)),
        *date_widgets(face, 'aod-', dim(WHITE, AOD_DIM), 14, 20),
    ]


def screen(widgets):
    layered = [dict(widget, z=index, allowOverlap=True) for index, widget in enumerate(widgets)]
    return dict(background='#000000', widgets=layered)


def build(key, theme):
    project = WORK / key
    shutil.rmtree(project, ignore_errors=True)
    face = Face(project)
    normal = screen(normal_widgets(face, theme))
    aod = dict(screen(aod_widgets(face)), enabled=True)
    face.write_text()

    output = f'bubble-pop-{key}'
    layout = dict(formatVersion=1, canvas=dict(width=212, height=520, clip='pill'),
                  assets=dict(digitSets=face.digit_sets), normal=normal, aod=aod)
    manifest = dict(formatVersion=1, id=BUILD_ID, name=output, author='carterariane20', version='2.0.0',
                    device='xiaomi-smart-band-10', preview='generated', output=output,
                    compiler=dict(target='native', imageCompression=True))
    (project / 'layout.json').write_text(json.dumps(layout, ensure_ascii=False))
    (project / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False))
    subprocess.run([TSX, TOOLKIT / 'cli/index.ts', 'package', project], cwd=TOOLKIT, check=True)


for theme_key, theme_config in THEMES.items():
    build(theme_key, theme_config)
