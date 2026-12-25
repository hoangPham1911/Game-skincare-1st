// The owner does not want anybody to follow the game and get hurt, so no text may advise, give a dose or say what a product is for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../src/i18n/', import.meta.url);
const flat = (o, p) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, String(v).normalize('NFC')]]));
const texts = ['vi', 'en'].flatMap((lang) => readdirSync(new URL(`${lang}/`, dir)).filter((f) => f.endsWith('.json'))
  .flatMap((f) => flat(JSON.parse(readFileSync(new URL(`${lang}/${f}`, dir), 'utf8')), `${f.replace('.json', '')}.`).map(([key, text]) => ({ lang, key, text }))));

// JavaScript's \b does not know Vietnamese letters, so word edges are written out.
const word = (body) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, 'iu');
const treat = 'dùng|bôi|uống|thoa|tránh|đi khám|khám|rửa|nặn|ngừng|ngưng|tiêm|chườm|giữ|kiêng|hạn chế|thử|chích|đắp|gặp bác sĩ|đến bệnh viện|dưỡng|chống nắng';
const everywhere = {
  'dose, Vietnamese': word('liều|liều lượng|hàm lượng|nồng độ'),
  'dose, English': word('dose|doses|dosage|dosing|strength'),
  amount: /\d\s?(?:mg|mcg|µg|ml|g|iu|%)(?![\p{L}\p{N}])/iu,
  'how often, Vietnamese': word('(?:\\d+|một|hai|ba|bốn|vài) lần (?:mỗi|một|trong|/) ?(?:ngày|tuần)|(?:ngày|tuần) (?:\\d+|hai|ba|bốn) lần|cách (?:\\d+|mỗi) (?:giờ|tiếng)'),
  'how often, English': word('(?:once|twice|\\d+ times|two times|three times|four times) (?:a|per|each|every) (?:day|week)|(?:once|twice) (?:daily|weekly)|every \\d+ hours'),
  'use, English': word('(?:apply|take|swallow|rub|smear|inject)(?: \\S+){0,6} (?:daily|twice|times|overnight|every (?:day|night|morning))'),
  'apply it': word('apply (?:a|the|to|it|twice|once|on)'),
  'advice, Vietnamese': word(`(?:nên|hãy|cần|phải|đừng|không nên|chớ) (?:${treat})`),
  'advice, English': word("should|shouldn't|ought to|must (?:use|take|apply|avoid|see)|recommend|recommends|recommended|recommendation|you need to (?:use|take|apply|see|avoid)|try (?:using|applying|taking)|avoid (?:using|squeezing|sun)|talk to your doctor|see a doctor|consult"),
  'order, Vietnamese': word('chỉ định|hướng dẫn sử dụng|cách dùng|khuyên|khuyến cáo'),
  'order, English': word('indicated for|directions|instructions for use|prescribed for'),
};
// Labels carry name, ingredient, type and allergens. Not what the product does.
const labels = {
  'purpose, Vietnamese': word('trị|chữa|điều trị|giúp|làm dịu|làm sạch mụn|giảm|ngừa|phòng ngừa|đặc trị|dùng cho|dùng để|dành cho|tác dụng|công dụng|hiệu quả'),
  'purpose, English': word('treats?|treatment|heals?|cures?|helps?|relieves?|reduces?|prevents?|soothes?|good for|used for|used to|for (?:acne|pimples|blackheads|redness|itching)|effective|removes?'),
};
const disclaimer = (key) => key.startsWith('ui.disclaimer');
const isLabel = (key) => /^(?:sim\.products|sim\.allergens|ui\.label|tools)\./.test(key);
const hits = (key, text) => [...Object.entries(everywhere), ...(isLabel(key) ? Object.entries(labels) : [])].filter(([, r]) => r.test(text)).map(([name]) => name);

test('no text in any language gives advice, a dose or a purpose', () => {
  assert.ok(texts.length > 400, `only ${texts.length} texts were read`);
  assert.deepEqual(texts.filter(({ key }) => !disclaimer(key)).flatMap(({ lang, key, text }) => hits(key, text).map((why) => `${lang} ${key} (${why}): ${text}`)), []);
});
test('the scan does catch advice when there is some', () => {
  const advice = ['Bạn nên dùng kem này', 'Hãy bôi lên mũi', 'Liều thấp', 'Viên 500 mg', 'Dung dịch 2%', 'Ngày hai lần', 'Uống 2 lần mỗi ngày', 'Cần đi khám ngay', 'Đừng nặn', 'You should wash', 'Apply twice', 'Take one tablet daily', 'Recommended for you', 'Low dosage', 'Use it, twice a day', 'See a doctor'];
  for (const s of advice) assert.ok(hits('sim.says.x', s.normalize('NFC')).length, `missed: ${s}`);
  for (const s of ['Kem trị mụn', 'Giúp da sáng', 'Treats acne', 'Good for redness']) assert.ok(hits('sim.products.x.type', s.normalize('NFC')).length, `missed on a label: ${s}`);
});
test('the scan leaves ordinary lines alone', () => {
  for (const s of ['Tôi đau quá nên không ngủ được.', 'Mỗi ngày', 'Every day', 'Tôi phải đeo khẩu trang.', 'Will it fill in again?', 'I take the bus.', 'Dừng']) assert.deepEqual(hits('sim.says.x', s.normalize('NFC')), [], s);
});
test('labels have a name, an ingredient and a type and nothing else', () => {
  for (const lang of ['vi', 'en']) for (const [id, label] of Object.entries(JSON.parse(readFileSync(new URL(`${lang}/sim.json`, dir), 'utf8')).products)) assert.deepEqual(Object.keys(label).sort(), ['ingredient', 'name', 'type'], `${lang} ${id}`);
});
