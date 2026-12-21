import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useState,
	type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, Info, ShieldAlert } from 'lucide-react';

type ConfirmVariant = 'danger' | 'default' | 'warning';

type ConfirmOptions = {
	title: string;
	description?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	variant?: ConfirmVariant;
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/**
 * Reusable confirmation modal that replaces the browser's native `confirm()`.
 * Returns a Promise<boolean> — `true` when the user confirms, `false` otherwise.
 * Styled to match Campus Companion (navy/blue theme), centered, animated,
 * responsive, with Escape-to-close and overlay-click-to-cancel.
 */
export function useConfirm(): ConfirmFn {
	const ctx = useContext(ConfirmContext);
	if (!ctx) {
		throw new Error('useConfirm must be used within <ConfirmProvider>');
	}
	return ctx;
}

const VARIANT_ICON: Record<ConfirmVariant, ReactNode> = {
	danger: <Trash2 size={22} />,
	warning: <ShieldAlert size={22} />,
	default: <Info size={22} />,
};

export function ConfirmProvider({ children }: { children: ReactNode }) {
	const [state, setState] = useState<{
		options: ConfirmOptions;
		resolve: (value: boolean) => void;
		closing: boolean;
	} | null>(null);

	const confirm = useCallback<ConfirmFn>((options) => {
		return new Promise<boolean>((resolve) => {
			setState({ options, resolve, closing: false });
		});
	}, []);

	const close = useCallback((value: boolean) => {
		setState((prev) => {
			if (!prev || prev.closing) return prev;
			// Start the exit animation, then resolve after it finishes.
			window.setTimeout(() => {
				prev.resolve(value);
				setState(null);
			}, 160);
			return { ...prev, closing: true };
		});
	}, []);

	useEffect(() => {
		if (!state) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') close(false);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [state, close]);

	const variant = state?.options.variant ?? 'danger';
	const confirmLabel = state?.options.confirmLabel ?? 'Ya, Hapus';
	const cancelLabel = state?.options.cancelLabel ?? 'Batal';

	return (
		<ConfirmContext.Provider value={confirm}>
			{children}
			{state &&
				createPortal(
					<div
						className={`confirm-overlay${state.closing ? ' is-closing' : ''}`}
						role="dialog"
						aria-modal="true"
						aria-labelledby="confirm-title"
						aria-describedby="confirm-desc"
						onClick={() => close(false)}
					>
						<div
							className={`confirm-modal variant-${variant}${state.closing ? ' is-closing' : ''}`}
							onClick={(e) => e.stopPropagation()}
						>
							<div className={`confirm-icon variant-${variant}`}>
								{VARIANT_ICON[variant]}
							</div>
							<h2 id="confirm-title" className="confirm-title">
								{state.options.title}
							</h2>
							{state.options.description && (
								<p id="confirm-desc" className="confirm-desc">
									{state.options.description}
								</p>
							)}
							<div className="confirm-actions">
								<button
									type="button"
									className="confirm-cancel"
									onClick={() => close(false)}
								>
									{cancelLabel}
								</button>
								<button
									type="button"
									className={`confirm-accept variant-${variant}`}
									onClick={() => close(true)}
									autoFocus
								>
									{confirmLabel}
								</button>
							</div>
						</div>
					</div>,
					document.body,
				)}
		</ConfirmContext.Provider>
	);
}
