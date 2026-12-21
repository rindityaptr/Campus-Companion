// Mekanisme sensor bersama untuk Community dan tampilan AI Advisor / Admin Chat Log.
// Aturan Community diperketat secara terpisah agar perilaku sensor AI tetap sama.
const WORDS = [
  'anjing', 'anjir', 'anjay', 'anjeng', 'anjrit', 'bangsat', 'bajingan', 'brengsek', 'kampret', 'keparat',
  'sialan', 'jancok', 'jancuk', 'dancok', 'cuk', 'asu', 'babi', 'monyet', 'celeng', 'kunyuk',
  'kimak', 'pukimak', 'pantek', 'bacot',
  'goblok', 'goblog', 'tolol', 'bego', 'bodoh', 'dungu', 'idiot', 'otak udang', 'sinting',
  'bencong', 'banci',
  'kontol', 'memek', 'ngentot', 'entot', 'ngewe', 'pepek', 'peler', 'puki', 'coli', 'bokep',
  'sange', 'lonte', 'pelacur', 'perek', 'jablay', 'sundal', 'jembut', 'titit', 'tai', 'taik', 'tahi',
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bullshit', 'bitch', 'bastard', 'asshole',
  'dick', 'pussy', 'cunt', 'slut', 'whore', 'retard', 'wtf', 'stfu',
];
const LEET = {
  a: '[a4@]', e: '[e3]', i: '[i1!]', o: '[o0]', s: '[s5$]', t: '[t7]', g: '[g9]', b: '[b8]',
};
function letterPattern(ch) {
  return (LEET[ch] || ch) + '+';
}
function wordPattern(word, separator = '') {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    if (i > 0 && word[i] !== ' ' && word[i - 1] !== ' ') out += separator;
    out += word[i] === ' ' ? ' ' : letterPattern(word[i]);
  }
  return out;
}
function buildPattern(words, separator = '') {
  return new RegExp(
    '(^|[^a-z0-9])(' + words.slice().sort((a, b) => b.length - a.length).map(word => wordPattern(word, separator)).join('|') + ')(?![a-z0-9])',
    'gi',
  );
}
// Singkatan dan pemisah ejaan untuk AI dipertahankan tanpa perubahan.
// Tidak menerima spasi antarkarakter agar kata normal terpisah tidak digabung.
const ADVISOR_SEPARATOR = '[._\\-\u200b-\u200d\u2060\ufeff]*';
const ADVISOR_PATTERN = buildPattern(WORDS.concat([
  'anjg', 'anj', 'ajg', 'bgst', 'bgsat', 'bngst', 'bjgn', 'gblk', 'gblg',
  'kntl', 'kntol', 'knt', 'mmk', 'ngntot', 'ngentod', 'jnck', 'jncok',
]), ADVISOR_SEPARATOR);
// Spasi, tanda baca, dan karakter format tak terlihat boleh menyamarkan huruf.
// Tidak melintasi huruf/angka lain: kata normal seperti "anjungan" tetap utuh.
const COMMUNITY_SEPARATOR = '[\\s\\x27#%^&?<>"`\u034f._,;:!~*+|/\\\\()\\[\\]{}=\\-\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]*';
const COMMUNITY_WORDS = WORDS.concat([
  'anjg', 'anj', 'ajg', 'anjer', 'anjirrr', 'anjrot', 'anjink', 'anjingg',
  'bgst', 'bgsat', 'bngst', 'bangke', 'bangkehh', 'bajing', 'bjgn',
  'gblk', 'gblg', 'goblek', 'goblox', 'geblek', 'goblog', 'goblo', 'bloon',
  'kntl', 'kntol', 'knt', 'kontil', 'kontod', 'mmk', 'memex',
  'ngntot', 'ngentod', 'ngentud', 'ngentot', 'ngewe', 'jnck', 'jncok', 'jancox',
  'cok', 'cuk', 'pukima', 'pukimau', 'pukimak', 'panteq', 'pntk', 'taii',
  'taek', 'fuckboy', 'fck', 'fuk', 'fvck', 'sh1t', 'b1tch',
  // Tambahan daftar pengguna khusus Community; kamus lama dan sensor AI tetap utuh.
  'anjing', 'asu', 'bangsat', 'bajingan', 'brengsek', 'kampret', 'keparat',
  'bedebah', 'bangke', 'bangkai', 'monyet', 'babi', 'kunyuk', 'sialan',
  'setan', 'iblis', 'laknat', 'kurang ajar', 'biadab', 'tai', 'taik',
  'goblok', 'tolol', 'bego', 'bodoh', 'idiot', 'dungu', 'geblek',
  'otak udang', 'oon', 'bloon', 'sinting', 'gila', 'idiot', 'pecundang',
  'sampah', 'tidak berguna', 'tidak becus', 'payah', 'hina',
  'kontol', 'memek', 'ngentot', 'ngewe', 'jembut', 'pepek',
  'titit', 'peler', 'kimak', 'entot', 'ngentod',
  'brengsek', 'fuck', 'fucking', 'shit', 'bullshit', 'asshole',
  'bitch', 'bastard', 'dick', 'pussy', 'motherfucker',
  'anj', 'anjg', 'njing', 'jing', 'anjir', 'jir', 'asw', 'asuuh', 'asuu',
  'bgst', 'bngst', 'bngsat', 'bjngn', 'bajingn', 'brngsek', 'brengsk',
  'gblk', 'bg', 'bgo', 'ktl', 'kontl', 'mmk', 'memk', 'meki',
  'ngntt', 'ngntd', 'ngew', 'ngw', 'ewe',
  'fck', 'fk', 'sht', 'btch', 'bich', 'bith',
  'pecundang', 'menjijikan', 'pengecut',
]);
const COMMUNITY_LEET = {
  a: '[a4@àáâãäå]', e: '[e3èéêë]', i: '[i1!ìíîï]', o: '[o0òóôõö]',
  s: '[s5$]', t: '[t7+]', g: '[g9]', b: '[b8]', u: '[uùúûü]', c: '[cç]',
};
function communityWordPattern(word) {
  return Array.from(word).map(ch => {
    if (ch === ' ') return COMMUNITY_SEPARATOR;
    const letter = COMMUNITY_LEET[ch] || ch;
    return letter + '(?:' + COMMUNITY_SEPARATOR + letter + ')*';
  }).join(COMMUNITY_SEPARATOR);
}
const COMMUNITY_PATTERN = new RegExp(
  '(^|[^a-z0-9À-ÖØ-öø-ÿ])(' + Array.from(new Set(COMMUNITY_WORDS)).sort((a, b) => b.length - a.length).map(communityWordPattern).join('|') + ')(?![a-z0-9À-ÖØ-öø-ÿ])',
  'gi',
);
/** Community: pertahankan karakter pertama/terakhir, termasuk singkatan dan ejaan terpisah. */
function censor(text, onMasked) {
  if (!text) return text;
  const source = String(text);
  const exceptions = Array.from(source.matchAll(/(^|[^a-z0-9À-ÖØ-öø-ÿ])(?:(?:e\.|bakteri)\s+coli|tahi\s+lalat|bank\s+sampah|bab\s+(?:[0-9]+|[ivx]+))(?![a-z0-9À-ÖØ-öø-ÿ])/gi)).map(match => ({
    start: match.index + match[1].length,
    end: match.index + match[0].length,
  }));
  return source.replace(COMMUNITY_PATTERN, (_, before, bad, offset) => {
    const start = offset + before.length;
    if (!/[a-z]/i.test(bad) || exceptions.some(range => start < range.end && start + bad.length > range.start)) return before + bad;
    const characters = Array.from(bad);
    const masked = characters[0] + '*'.repeat(Math.max(0, characters.length - 2)) + characters[characters.length - 1];
    if (onMasked) onMasked(bad, masked, start);
    return before + masked;
  });
}
function censorRecord(record, fields) {
  for (const field of fields) {
    const value = record.getString(field);
    if (value) {
      const clean = censor(value);
      if (clean !== value) record.set(field, clean);
    }
  }
}
/** Tampilan AI: sensor penuh sesuai panjang kata, tanpa mengubah data tersimpan. */
function censorAdvisor(text) {
  if (!text) return text;
  return String(text).replace(ADVISOR_PATTERN, (_, before, bad) => before + '*'.repeat(bad.length));
}
// File yang sama dapat dimuat oleh JSVM PocketBase maupun Vite sebagai efek samping.
// AI memakai kamus dan format Community yang sama, tanpa daftar salinan.
globalThis.campusAdvisorCensor = censor;
// Normalisasi konten lama dan sensor blok teks menggunakan mesin yang sama.
globalThis.campusAdvisorContentCensor = censorAiContent;

/** Sensor teks terlihat saja; referensi gambar, metadata, dan tool tetap utuh. */
function censorAiContent(content) {
  // Older hooks serialized JSONRaw bytes as numeric arrays. Recover their
  // UTF-8 JSON on read so existing history can still be sent to the model.
  // Decode only whole byte arrays, never image references or event metadata.
  for (let depth = 0; depth < 8 && Array.isArray(content) && content.length > 0 && content.every(value => Number.isInteger(value) && value >= 0 && value <= 255); depth++) {
    try {
      const encoded = content.map(value => '%' + value.toString(16).padStart(2, '0')).join('');
      content = JSON.parse(decodeURIComponent(encoded));
    } catch (_) {
      return [];
    }
  }
  if (Array.isArray(content) && content.length > 0 && content.every(value => typeof value === 'number')) return [];
  if (typeof content === 'string') return censor(content);
  if (!Array.isArray(content)) return content;
  const blocks = JSON.parse(JSON.stringify(content));
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!block || typeof block !== 'object') continue;
    if (block.type === 'text' && typeof block.text === 'string') {
      let end = i + 1;
      let text = block.text;
      while (end < blocks.length && blocks[end] && blocks[end].type === 'text' && typeof blocks[end].text === 'string') {
        text += blocks[end].text;
        end++;
      }
      block.text = censor(text);
      for (let j = i + 1; j < end; j++) blocks[j].text = '';
      i = end - 1;
      continue;
    }
    if (block.type !== 'content' || !block.data || typeof block.data.content !== 'string') continue;
    // Fragmen berurutan harus disensor sebagai satu teks, bukan per token.
    let end = i + 1;
    let text = block.data.content;
    while (end < blocks.length && blocks[end] && blocks[end].type === 'content' && blocks[end].data && typeof blocks[end].data.content === 'string') {
      text += blocks[end].data.content;
      end++;
    }
    block.data.content = censor(text);
    for (let j = i + 1; j < end; j++) blocks[j].data.content = '';
    i = end - 1;
  }
  return blocks;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { censor, censorRecord, censorAdvisor, censorAiContent, WORDS };
}
