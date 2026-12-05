// Текстовый файл внутри мода: что изменено, на какой версии Dota собрано, какие файлы и правила внутри.
// Нужен, чтобы по чужому VPK быстро понять, отчего он ломает игру. Игра этот файл не читает.
import { same } from './cssgen.js';

export const REPORT_PATH = 'hudstudio/info.txt';
export const SITE_URL = 'https://vpkgod.github.io/dota-hud-studio/';

const kb = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;
const json = (value) => JSON.stringify(value);
const title = (control) => [control.sub, control.label].filter(Boolean).join(' → ');

const pad2 = (n) => String(n).padStart(2, '0');
const stamp = (date) => `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())} `
  + `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())} UTC`;

const FILE_NOTES = [
  [/^panorama\/styles\//, 'стиль игры этой версии + наши правила в конце'],
  [/^panorama\/layout\//, 'ЗАМЕНЯЕТ разметку игры целиком (видео в портрете): после обновления Dota собрать заново'],
  [/^panorama\/videos\//, 'видео'],
  [/^panorama\/images\/hudstudio\//, 'своя картинка'],
  [/^panorama\/images\//, 'подмена картинки игры'],
];
const noteFor = (path) => (FILE_NOTES.find(([re]) => re.test(path)) || [null, ''])[1];

/**
 * controls, values — как у buildMod; files — [{ path, size }] без самого отчёта;
 * rules — { файл стиля: дописанные правила }; game — { build, date } файлов игры, на которых собран сайт;
 * layout — { build } версии игры, под которую собрана готовая разметка; slot — номер файла.
 */
export function buildReport({ controls, values, files, rules, game = {}, layout = {}, slot, name, builtAt = new Date(), userAgent = '' }) {
  const changed = controls.filter((c) => c.id in values && !same(values[c.id], c.default));
  const lines = [
    'Dota HUD Studio — сведения о сборке (игра этот файл не читает)',
    `Сайт: ${SITE_URL}`,
    `Собрано: ${stamp(builtAt)}`,
    `Файл: ${name} (номер ${slot})`,
    `Файлы игры на сайте: сборка Dota ${game.build || '?'} (${game.date || 'дата неизвестна'})`,
  ];
  if (files.some((f) => f.path.startsWith('panorama/layout/'))) {
    lines.push(`Готовая разметка худа собрана под сборку Dota ${layout.build || '?'}`);
  }
  if (userAgent) lines.push(`Браузер: ${userAgent}`);
  lines.push('', 'Если игра вылетает с этим модом: сравни сборку Dota выше с версией игры (game/dota/steam.inf, ClientVersion)');
  lines.push('и проверь, нет ли в папке других модов с теми же файлами (особенно panorama/layout).', '');

  lines.push(`Изменённые настройки (${changed.length}):`);
  for (const c of changed) {
    lines.push(`- [${c.id}] ${title(c)}: ${json(values[c.id])}  (по умолчанию ${json(c.default)})`);
  }

  lines.push('', `Файлы в моде (${files.length}):`);
  for (const f of files) {
    const note = noteFor(f.path);
    lines.push(`- ${f.path}  ${kb(f.size)}${note ? `  — ${note}` : ''}`);
  }

  lines.push('', 'Правила, дописанные к стилям игры:');
  for (const [file, text] of Object.entries(rules)) {
    lines.push(`/* ${file} */`, text.replace(/\}(?=.)/g, '}\n'), '');
  }

  lines.push('Значения для повторной сборки (JSON):', json(Object.fromEntries(changed.map((c) => [c.id, values[c.id]]))), '');
  return lines.join('\n');
}
