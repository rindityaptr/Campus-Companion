import pb from '@/lib/pocketbase-client';

/**
 * "Ingat saya di perangkat ini".
 *
 * Jika tidak dicentang, tiap tab menyimpan salinan sesi di sessionStorage dan
 * token di localStorage dihapus saat tab ditutup. Tab lain yang masih terbuka
 * memulihkan token itu dari salinannya, sehingga sesi baru berakhir setelah
 * tab terakhir ditutup. Logout menghapus FLAG lebih dulu, jadi tidak dipulihkan.
 */
const STORAGE_KEY = 'pocketbase_auth';
const FLAG = 'cc_session_only';

let bound = false;

const isSessionOnly = () => localStorage.getItem(FLAG) === '1';

function restoreFromTab() {
	const data = sessionStorage.getItem(STORAGE_KEY);
	if (!data) return;
	try {
		const { token, record } = JSON.parse(data);
		// save() juga memberi tahu useAuth bahwa pengguna masih masuk.
		if (token) pb.authStore.save(token, record);
	} catch {
		sessionStorage.removeItem(STORAGE_KEY);
	}
}

function bindEvents() {
	if (bound || typeof window === 'undefined') return;
	bound = true;

	window.addEventListener('pagehide', () => {
		if (isSessionOnly()) localStorage.removeItem(STORAGE_KEY);
	});

	window.addEventListener('pageshow', event => {
		if (event.persisted && isSessionOnly() && !localStorage.getItem(STORAGE_KEY)) restoreFromTab();
	});

	// Hanya dipicu oleh perubahan dari tab lain.
	window.addEventListener('storage', event => {
		if (event.key !== STORAGE_KEY) return;
		const current = localStorage.getItem(STORAGE_KEY);
		if (!isSessionOnly()) {
			sessionStorage.removeItem(STORAGE_KEY);
		} else if (current) {
			sessionStorage.setItem(STORAGE_KEY, current);
		} else {
			restoreFromTab();
		}
	});
}

/** Panggil tepat setelah `pb.authStore.save(...)` saat login. */
export function persistSession(remember: boolean) {
	if (typeof window === 'undefined') return;
	bindEvents();
	if (remember) {
		localStorage.removeItem(FLAG);
		sessionStorage.removeItem(STORAGE_KEY);
		return;
	}
	localStorage.setItem(FLAG, '1');
	const data = localStorage.getItem(STORAGE_KEY);
	if (data) sessionStorage.setItem(STORAGE_KEY, data);
}

/** Panggil saat aplikasi dimuat, sebelum sesi dibaca. */
export function restoreSessionIfNeeded() {
	if (typeof window === 'undefined') return;
	bindEvents();
	if (!isSessionOnly()) return;
	const current = localStorage.getItem(STORAGE_KEY);
	if (current) {
		sessionStorage.setItem(STORAGE_KEY, current);
	} else {
		restoreFromTab();
	}
}

/** Panggil saat logout, sebelum `pb.authStore.clear()`. */
export function clearRememberedSession() {
	if (typeof window === 'undefined') return;
	localStorage.removeItem(FLAG);
	sessionStorage.removeItem(STORAGE_KEY);
}

// Setiap kali sesi diakhiri di tab ini (logout, atau token ditolak server),
// salinannya ikut dihapus. Karena FLAG hilang lebih dulu, tab lain tidak
// memulihkan token yang sudah dicabut dan halaman tidak memuat ulang terus.
if (typeof window !== 'undefined') {
	const clearAuth = pb.authStore.clear.bind(pb.authStore);
	pb.authStore.clear = () => {
		clearRememberedSession();
		clearAuth();
	};
}

export { pb };
