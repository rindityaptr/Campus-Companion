/// <reference path="../pb_data/types.d.ts" />

// Allow an authenticated Admin Prodi to read every event_participations
// record (for the Admin Reports Community Activity total), while students
// still only see their own registrations. Public access stays denied.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('event_participations');
  collection.listRule =
    "@request.auth.role = 'admin' || (owner = @request.auth.id && @request.auth.id != '')";
  collection.viewRule =
    "@request.auth.role = 'admin' || (owner = @request.auth.id && @request.auth.id != '')";
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('event_participations');
  collection.listRule = "@request.auth.id != '' && owner = @request.auth.id";
  collection.viewRule = "@request.auth.id != '' && owner = @request.auth.id";
  app.save(collection);
});
