/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const settings = app.settings();
  const limits = {
    '*:auth': { duration: 5 * 60, maxRequests: 300 },
    'users:create': { duration: 60 * 60, maxRequests: 200 },
    '*:requestOTP': { duration: 60 * 60, maxRequests: 300 },
    '*:requestPasswordReset': { duration: 60 * 60, maxRequests: 60 },
    '/api/': { duration: 5 * 60, maxRequests: 6000 },
  };
  const rules = (settings.rateLimits.rules || []).map((rule) => ({
    label: rule.label,
    audience: rule.audience,
    duration: rule.duration,
    maxRequests: rule.maxRequests,
  }));
  for (const label of Object.keys(limits)) {
    const existing = rules.find((rule) => rule.label === label && rule.audience === '');
    if (existing) {
      existing.duration = limits[label].duration;
      existing.maxRequests = limits[label].maxRequests;
    } else {
      rules.push({ label, audience: '', ...limits[label] });
    }
  }
  settings.rateLimits.enabled = true;
  settings.rateLimits.rules = rules;
  app.save(settings);
}, (app) => {
  const settings = app.settings();
  const previous = {
    '*:auth': { duration: 5 * 60, maxRequests: 20 },
    'users:create': { duration: 60 * 60, maxRequests: 20 },
    '*:requestOTP': { duration: 60 * 60, maxRequests: 10 },
    '*:requestPasswordReset': { duration: 60 * 60, maxRequests: 5 },
    '/api/': { duration: 5 * 60, maxRequests: 600 },
  };
  settings.rateLimits.rules = (settings.rateLimits.rules || []).map((rule) => ({
    label: rule.label,
    audience: rule.audience,
    duration: rule.audience === '' && previous[rule.label] ? previous[rule.label].duration : rule.duration,
    maxRequests: rule.audience === '' && previous[rule.label] ? previous[rule.label].maxRequests : rule.maxRequests,
  }));
  app.save(settings);
});
