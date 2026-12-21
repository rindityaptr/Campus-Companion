/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const settings = app.findCollectionByNameOrId('settings');
  const fields = [
    { name: 'study_years', min: 1, max: 20 },
    { name: 'graduation_month', min: 1, max: 12 },
    { name: 'deadline_day', min: 1, max: 31 },
    { name: 'deadline_month', min: 1, max: 12 },
  ];
  for (const field of fields) {
    if (!settings.fields.getByName(field.name)) settings.fields.add(new NumberField({ ...field, onlyInt: true }));
  }
  app.save(settings);
  let records = app.findAllRecords('settings');
  if (!records.length) {
    const record = new Record(settings);
    record.set('id', $security.sha256('settings:main').substring(0, 15));
    records = [record];
  }
  for (const record of records) {
    if (!record.get('study_years')) record.set('study_years', 4);
    if (!record.get('graduation_month')) record.set('graduation_month', 8);
    if (!record.get('deadline_day')) record.set('deadline_day', 30);
    if (!record.get('deadline_month')) record.set('deadline_month', 6);
    app.save(record);
  }
}, (app) => {
  const settings = app.findCollectionByNameOrId('settings');
  for (const name of ['study_years', 'graduation_month', 'deadline_day', 'deadline_month']) settings.fields.removeByName(name);
  app.save(settings);
});
