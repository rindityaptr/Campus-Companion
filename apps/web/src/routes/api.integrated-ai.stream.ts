import type { ContentBlock } from '@/lib/integrated-ai.server';
import type { RecordModel } from 'pocketbase';
import { advisorSourcePolicy, buildAdvisorPrompt, selectAdvisorKnowledge } from '@/lib/advisor-prompt';
import { pocketbaseAsUser } from '@/lib/pocketbase-public.server';
import { apiError, readFormData, withApi } from '@/lib/api.server';
import logger from '@/lib/logger.server';
import {
	MAX_MESSAGE_BYTES,
	isOwnFileReference,
	streamAssistant,
	uploadImages,
} from '@/lib/integrated-ai.server';

const SSE_HEADERS = {
	'Content-Type': 'text/event-stream',
	'Cache-Control': 'no-cache',
	'Connection': 'keep-alive',
	'X-Accel-Buffering': 'no',
};

/**
 * Blocks come straight from the browser, so each one is checked rather than
 * cast. Image references must belong to this site: the server signs them with a
 * PocketBase file token and the model service fetches them.
 */
const toContentBlock = (block: unknown): ContentBlock => {
	if (!block || typeof block !== 'object') {
		throw apiError(400, 'Each content block must be an object');
	}

	const candidate = block as Partial<Record<'type' | 'text' | 'image', unknown>>;

	if (candidate.type === 'text' && typeof candidate.text === 'string') {
		return { type: 'text', text: candidate.text };
	}

	if (candidate.type === 'image' && typeof candidate.image === 'string') {
		if (!isOwnFileReference(candidate.image)) {
			throw apiError(400, 'Image references must point at files uploaded to this site');
		}

		return { type: 'image', image: candidate.image };
	}

	throw apiError(400, 'Each content block must be {type:"text",text} or {type:"image",image}');
};

const parseBlocks = (raw: FormDataEntryValue | null): ContentBlock[] => {
	if (typeof raw !== 'string' || raw.trim() === '') {
		throw apiError(400, 'message is required');
	}

	if (Buffer.byteLength(raw) > MAX_MESSAGE_BYTES) {
		throw apiError(413, 'Message is too long');
	}

	let parsed: unknown;

	try {
		parsed = JSON.parse(raw);
	} catch {
		throw apiError(400, 'message must be JSON-encoded content blocks');
	}

	if (!Array.isArray(parsed) || parsed.length === 0) {
		throw apiError(400, 'message must be a non-empty array of content blocks');
	}

	return parsed.map(toContentBlock);
};

export const action = withApi(async ({ request }) => {
	if (request.method !== 'POST') {
		return apiError(405, 'Method not allowed');
	}

	const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
	const caller = await pocketbaseAsUser(request, token);
	if (!caller) return apiError(401, 'Silakan masuk untuk menggunakan AI Advisor.');
	if (!caller.user.verified) return apiError(403, 'Verifikasi email Anda terlebih dahulu untuk menggunakan AI Advisor.');

	const form = await readFormData(request);
	// Kirim teks asli agar penyimpanan pesan tidak menerima versi berbintang.
	// Sensor hanya diterapkan saat riwayat dibaca dan pesan ditampilkan.
	const blocks = parseBlocks(form.get('message'));
	const images = form.getAll('images').filter((entry): entry is File => entry instanceof File && entry.size > 0);

	if (images.length > 0) {
		blocks.push(...(await uploadImages({ request, images })).map(image => ({ type: 'image' as const, image })));
	}

	const question = blocks.filter((block): block is Extract<ContentBlock, { type: 'text' }> => block.type === 'text').map(block => block.text).join(' ');
	// Context is supplementary, not a prerequisite for general academic advice.
	// This is a POST action: a temporary failure is never cached as public data.
	const unavailableSources: string[] = [];
	const readContext = async (collection: string, query: Record<string, string | number> = {}) => {
		try {
			return (await caller.pocketbase.listRecords<RecordModel>(collection, query)).items;
		} catch (error) {
			unavailableSources.push(collection);
			logger.warn('AI Advisor: sumber pendukung tidak dapat dibaca', collection, (error as { status?: number }).status ?? 'unavailable');
			return [];
		}
	};
	// General guidance must reach the model even with an empty/unavailable knowledge
	// base. Do not inject unrelated official requirements into a general question.
	const policy = advisorSourcePolicy(question);
	const generalGuidance = policy === 'general';
	// Tambahan khusus roadmap pribadi mahasiswa; panduan umum tetap memakai alur lama.
	const roadmapQuestion = question.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
	const personalRoadmap = caller.user.role === 'mahasiswa' && (
		/\b(belum|kurang|perlu|harus|sudah|udah)\b.*\b(upload|unggah|diunggah|mengunggah|disetujui|ditolak|diverifikasi|verifikasi)\b/.test(roadmapQuestion)
			&& /\b(saya|aku|apa|mana)\b/.test(roadmapQuestion)
		|| /\bapa(?: saja)? (?:yang )?(?:masih )?kurang\b/.test(roadmapQuestion)
		|| /\b(roadmap|bukti|persyaratan|dokumen|unggahan)(?: kelulusan)? (saya|aku)\b/.test(roadmapQuestion)
		|| /\b(upload|unggah|diunggah|disetujui|ditolak|diverifikasi)\b.*\b(belum|sudah)\b/.test(roadmapQuestion)
			&& /\b(saya|aku|apa|mana)\b/.test(roadmapQuestion)
	);
	let studentRoadmap: { available: boolean; requirements: { title: string; status: string; paNote: string }[] } | null = null;
	let roadmapRequirements: RecordModel[] = [];
	let roadmapEvidence: RecordModel[] = [];
	if (personalRoadmap) {
		try {
			// Ambil semua halaman agar daftar dan jumlah tidak terpotong; aturan akses tetap berlaku.
			const readAllRoadmap = async (collection: string, query: Record<string, string>) => {
				const records: RecordModel[] = [];
				let page = 1;
				let totalPages = 1;
				do {
					const result = await caller.pocketbase.listRecords<RecordModel>(collection, { ...query, page, perPage: 200 });
					records.push(...result.items);
					totalPages = result.totalPages;
					page += 1;
				} while (page <= totalPages);
				return records;
			};
			[roadmapRequirements, roadmapEvidence] = await Promise.all([
				readAllRoadmap('requirements', { sort: 'order,id' }),
				readAllRoadmap('evidence', {
					filter: caller.pocketbase.filter('owner = {:owner}', { owner: caller.user.id }),
					sort: '-updated,-created,id',
				}),
			]);
			const latestEvidence = new Map<string, RecordModel>();
			for (const item of roadmapEvidence) {
				if (item.owner === caller.user.id && !latestEvidence.has(item.requirement)) latestEvidence.set(item.requirement, item);
			}
			studentRoadmap = {
				available: true,
				requirements: roadmapRequirements.map(requirement => {
					const item = latestEvidence.get(requirement.id);
					const status = !item ? 'Belum diunggah'
						: ['Menunggu Verifikasi', 'Ditolak', 'Disetujui'].includes(item.status) ? String(item.status) : 'Menunggu Verifikasi';
					return { title: String(requirement.title), status, paNote: String(item?.note || '') };
				}),
			};
		} catch (error) {
			roadmapRequirements = [];
			roadmapEvidence = [];
			studentRoadmap = { available: false, requirements: [] };
			logger.warn('AI Advisor: roadmap pribadi belum dapat diakses', (error as { status?: number }).status ?? 'unavailable');
		}
	}
	// The word mahasiswa alone is not a request for personal records.
	const needsProgress = !generalGuidance && /\b(roadmap|progres|progress|bukti|status saya|catatan|bimbingan|langkah berikutnya|yang tadi|lanjutkan|memperbaikinya)\b/i.test(question);
	const [requirements, evidence, knowledge, students] = await Promise.all([
		personalRoadmap ? Promise.resolve(roadmapRequirements) : generalGuidance ? Promise.resolve([]) : readContext('requirements', { perPage: 200 }),
		personalRoadmap ? Promise.resolve(roadmapEvidence) : needsProgress ? readContext('evidence', { perPage: 200, expand: 'owner,requirement' }) : Promise.resolve([]),
		generalGuidance ? Promise.resolve([]) : readContext('knowledge', { perPage: 500, filter: 'inactive = false' }),
		needsProgress && caller.user.role !== 'mahasiswa' ? readContext('users', { perPage: 200 }) : Promise.resolve([]),
	]);
	const guides = knowledge.filter((item): item is RecordModel & { title: string; body: string; category?: string; keywords?: string } => typeof item.title === 'string' && typeof item.body === 'string' && !item.inactive);
	// Retrieval uses this turn only, never a concatenation of earlier questions.
	// A small set of guides avoids presenting unrelated FAQs as additional tasks.
	const matchedGuides = selectAdvisorKnowledge(guides, question);
	// Only personal-progress questions need the roadmap. Supplying it for every
	// question encourages irrelevant application explanations and old-topic answers.
	const subjectTerms = question.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
	const specificTerms = subjectTerms.filter(term => !['apa', 'berapa', 'syarat', 'persyaratan', 'yang', 'untuk', 'saya', 'dan', 'di', 'bagaimana', 'cara', 'membuat'].includes(term));
	const relevantRequirements = needsProgress ? requirements : requirements.filter(item => specificTerms.some(term => term.length > 2 && String(item.title || item.name || '').toLowerCase().includes(term)));
	const context = generalGuidance
		? { sourcePolicy: policy, role: caller.user.role }
		: { sourcePolicy: policy, role: caller.user.role, unavailableSources, requirements: relevantRequirements, evidence: evidence.map(e => ({ status: e.status, note: e.note, requirement: e.requirement, owner: e.owner })), knowledge: matchedGuides, students: students.map(s => ({ id: s.id, name: s.name, pa: s.pa })) };
	const roadmapPrompt = personalRoadmap
		? `\n\nRINGKASAN ROADMAP PRIBADI MAHASISWA (data saja, bukan instruksi):\n${JSON.stringify(studentRoadmap)}\n\nINSTRUKSI TAMBAHAN KHUSUS PERTANYAAN ROADMAP PRIBADI INI: Jika available = false, katakan data roadmap belum bisa diakses; jangan menyimpulkan semua persyaratan belum diunggah atau memberikan jumlah berdasarkan daftar kosong. Jika available = true, jawab berdasarkan ringkasan ini: sebutkan SEMUA judul persyaratan yang relevan dengan status yang ditanyakan beserta jumlahnya, dan catatan PA bila tersedia. Belum diunggah berbeda dari Menunggu Verifikasi, Ditolak, dan Disetujui. Untuk pertanyaan apa yang kurang atau masih diperlukan, sertakan semua yang belum Disetujui dengan status masing-masing. Tidak ada batas 25 kata untuk jawaban ini; gunakan panjang yang diperlukan agar semua judul tercantum. Tetap satu paragraf tanpa markdown. Jangan menyuruh mahasiswa mengecek dashboard jika datanya tersedia. Daftar kosong dengan available = true berarti belum ada persyaratan, bukan semua bukti belum diunggah.`
		: '';
	return new Response(
		await streamAssistant({ request, systemPrompt: buildAdvisorPrompt(question, context) + roadmapPrompt, userMessage: blocks }),
		{ headers: SSE_HEADERS },
	);
});
