/// <reference path="../pb_data/types.d.ts" />

// Sensor hanya pada respons API, tanpa menulis ulang pesan atau riwayat tersimpan.
onRecordEnrich((e) => {
  const content = JSON.parse(e.record.getString('content') || '[]');
  e.record.set('content', require(`${__hooks}/profanity.js`).censorAiContent(content));
  e.next();
}, '_integratedAiMessages');
