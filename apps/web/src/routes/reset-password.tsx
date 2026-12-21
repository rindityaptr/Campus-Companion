import type { Route } from './+types/reset-password';
import { seo } from '@/lib/seo';
import { DosenResetConfirm } from '@/components/campus/dosen-reset-confirm';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Reset Password Dosen — Campus Companion',
		description: 'Atur ulang kata sandi akun Dosen Anda melalui tautan yang dikirim ke email kampus.',
		noindex: true,
	});
}

export default function ResetPassword() {
	return <DosenResetConfirm />;
}
