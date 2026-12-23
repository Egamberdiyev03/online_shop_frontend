import type { TelegramThemeParams } from '../services/telegram.service';

type Rgb = [number, number, number];

/** WCAG AA: oddiy matn uchun minimal kontrast */
const AA_TEXT = 4.5;
const WHITE = '#ffffff';
const BLACK = '#000000';

function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function isHex(value: string | undefined): value is string {
  return !!value && /^#[0-9a-f]{6}$/i.test(value);
}

/** `amount` = 0 bo'lsa `from`, 1 bo'lsa `to` qaytadi */
function mix(from: string, to: string, amount: number): string {
  const a = toRgb(from);
  const b = toRgb(to);
  return '#' + a
    .map((c, i) => Math.round(c + (b[i] - c) * amount).toString(16).padStart(2, '0'))
    .join('');
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map(c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Rangni barcha fonlarda o'qiladigan bo'lguncha `towards` tomon suradi */
function readable(color: string, backgrounds: string[], towards: string): string {
  for (let amount = 0; amount < 1; amount += 0.05) {
    const candidate = mix(color, towards, amount);
    if (backgrounds.every(bg => contrast(candidate, bg) >= AA_TEXT)) return candidate;
  }
  return towards;
}

/**
 * Telegram theme params -> dizayn tizimi tokenlari.
 * Asosiy ranglar kelmasa bo'sh obyekt qaytadi va ilovaning o'z palitrasi ishlaydi.
 */
export function telegramPalette(tp: TelegramThemeParams, isDark: boolean): Record<string, string> {
  if (!isHex(tp.bg_color) || !isHex(tp.text_color)) return {};

  const card = isHex(tp.section_bg_color) ? tp.section_bg_color : tp.bg_color;
  let page = isHex(tp.secondary_bg_color) ? tp.secondary_bg_color : tp.bg_color;
  // Sahifa va karta bir xil bo'lsa, kartalar ajralib turishi uchun fon biroz suriladi
  if (page.toLowerCase() === card.toLowerCase()) page = mix(card, BLACK, isDark ? 0.25 : 0.04);

  const strongest = isDark ? WHITE : BLACK;
  const subtle = mix(card, tp.text_color, 0.07);
  const surfaces = [page, card, subtle];
  const text = readable(tp.text_color, surfaces, strongest);
  const hint = isHex(tp.hint_color) ? tp.hint_color : mix(card, text, 0.6);
  const muted = readable(hint, surfaces, text);

  const palette: Record<string, string> = {
    '--bg-main': page,
    '--bg-card': card,
    '--bg-subtle': subtle,
    '--bg-chrome': card,
    '--bg-input': isDark ? page : card,
    '--text-main': text,
    '--text-muted': readable(mix(muted, text, 0.25), surfaces, text),
    '--text-light': muted,
    '--secondary': text,
    '--secondary-light': mix(text, muted, 0.4),
    '--border': mix(card, text, 0.12),
    '--border-strong': mix(card, text, 0.24)
  };

  if (isHex(tp.button_color)) {
    // Tugmalarda matn doim oq, shuning uchun tugma rangi kerak bo'lsa to'qlashtiriladi
    const primary = readable(tp.button_color, [WHITE], BLACK);
    const soft = mix(card, tp.button_color, isDark ? 0.22 : 0.12);
    const primaryText = readable(tp.button_color, [...surfaces, soft], strongest);
    palette['--primary'] = primary;
    palette['--primary-hover'] = mix(primary, BLACK, 0.12);
    palette['--primary-light'] = soft;
    palette['--primary-text'] = primaryText;
    palette['--primary-dark'] = primaryText;
    palette['--focus-ring'] = primaryText;
  }

  return palette;
}
