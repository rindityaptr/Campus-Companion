/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const messages = app.findCollectionByNameOrId('_integratedAiMessages');
    // Admin AI reads existing transcripts; owners retain their existing access.
    // Creation, updates, deletion and single-record access remain unchanged.
    messages.listRule = "@request.auth.id != '' && (userId = @request.auth.id || (@request.auth.role = 'admin' && @request.query.admin_ai = 'true'))";
    app.save(messages);
  },
  (app) => {
    const messages = app.findCollectionByNameOrId('_integratedAiMessages');
    messages.listRule = "@request.auth.id != '' && userId = @request.auth.id";
    app.save(messages);
  },
);
