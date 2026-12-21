/**
 * The backend sets it at publish from the site owner's site-health flag. The editor sandbox never has it,
 * so drafts and sites published before the flag build with the AI-readiness features off.
 */
export function isAiReadinessEnabled(): boolean {
	return process.env.HORIZONS_AI_READINESS === 'true';
}
