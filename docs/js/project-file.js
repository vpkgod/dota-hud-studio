// Сохранение проекта в файл и открытие из файла. Картинки и видео лежат внутри файла.
import { imageIds, sanitize } from './build/values.js';

const FORMAT = 'hudstudio-1';
const SECTION_FORMAT = 'hudstudio-section-1';

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export const safeFileName = (name) => (name.trim().replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 60) || 'my-hud');

async function packMedia(values, images, requireAll = false) {
  const packed = {};
  const tints = [];
  for (const id of imageIds(values)) {
    const blob = images.blob(id);
    if (!blob) {
      if (requireAll) throw new Error('missing media');
      continue;
    }
    const type = blob.type.split(';', 1)[0];
    packed[id] = await blobToDataUrl(blob.slice(0, blob.size, type));
    if (Object.values(values).some((v) => v && v.tint && v.id === id)) tints.push(id);
  }
  return { images: packed, tints };
}

function downloadJson(name, data) {
  downloadBlob(name, new Blob([JSON.stringify(data)], { type: 'application/json' }));
}

export async function exportProject({ name, values }, images) {
  downloadJson(`${safeFileName(name)}.hudstudio.json`,
    { format: FORMAT, name, values, ...await packMedia(values, images) });
}

export async function exportSection(group, projectValues, images) {
  const values = Object.fromEntries(group.controls.map(({ id }) => [id, projectValues[id]]));
  downloadJson(`${safeFileName(group.title)}.hudstudio-section.json`,
    { format: SECTION_FORMAT, group: group.id, values, ...await packMedia(values, images, true) });
}

async function restoreMedia(parsed, images, requiredIds) {
  const tints = new Set(Array.isArray(parsed.tints) ? parsed.tints : []);
  const embedded = parsed.images || {};
  const ids = requiredIds || Object.keys(embedded);
  for (const id of ids) {
    if (requiredIds && images.has(id)) continue;
    const url = Object.hasOwn(embedded, id) ? embedded[id] : null;
    const video = typeof url === 'string' && url.startsWith('data:video/webm;base64,');
    if (!video && !(typeof url === 'string' && url.startsWith('data:image/png;base64,'))) {
      if (requiredIds) throw new Error('missing media');
      continue;
    }
    const actualId = await images.add(await (await fetch(url)).blob(), { tint: tints.has(id), video });
    if (requiredIds && actualId !== id) throw new Error('invalid media');
  }
}

export async function readSection(file, groups, images) {
  const parsed = JSON.parse(await file.text());
  if (parsed?.format !== SECTION_FORMAT || !parsed.values || typeof parsed.values !== 'object' || Array.isArray(parsed.values)) {
    throw new Error('format');
  }
  const group = groups.find(({ id }) => id === parsed.group);
  const controls = group?.controls.filter(({ id }) => Object.hasOwn(parsed.values, id));
  if (!controls?.length) throw new Error('section');
  const values = sanitize(controls, parsed.values);
  await restoreMedia(parsed, images, imageIds(values));
  return { group, values };
}

/** { name, values } или ошибка, если файл не подходит. Картинки из файла попадают в хранилище. */
export async function readProject(file, controls, images) {
  const parsed = JSON.parse(await file.text());
  if (!parsed || parsed.format !== FORMAT || typeof parsed.values !== 'object') throw new Error('format');
  await restoreMedia(parsed, images);
  const values = sanitize(controls, parsed.values);
  // Ссылки на картинки, которых в файле не оказалось, убираем: иначе сборка споткнётся.
  for (const control of controls) {
    const value = values[control.id];
    if ((control.type === 'image' || control.type === 'video') && value && !images.has(value.id)) values[control.id] = null;
  }
  return { name: typeof parsed.name === 'string' ? parsed.name.slice(0, 60) : '', values };
}
