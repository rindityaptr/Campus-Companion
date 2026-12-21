import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
	index('routes/home.tsx'),
	route('login', 'routes/login.tsx'),
	route('reset-password', 'routes/reset-password.tsx'),
	route('admin', 'routes/admin.tsx'),
	route('api/auth/login', 'routes/api.auth.login.ts'),
	route('api/auth/admin-login', 'routes/api.auth.admin-login.ts'),
	route('api/auth/dosen-reset', 'routes/api.auth.dosen-reset.ts'),
	route('api/auth/student-reset', 'routes/api.auth.student-reset.ts'),
	route('api/admin/verify-student', 'routes/api.admin.verify-student.ts'),
	route('api/integrated-ai/stream', 'routes/api.integrated-ai.stream.ts'),
	route('sitemap.xml', 'routes/sitemap.xml.ts'),
	route('robots.txt', 'routes/robots.txt.ts'),
	route('llms.txt', 'routes/generated-llms.txt.ts'),
	route('api/health', 'routes/api.health.ts'),
	route('api/*', 'routes/api.$.ts'),
] satisfies RouteConfig;
