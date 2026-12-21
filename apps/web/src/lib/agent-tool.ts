import { aiReadinessEnabled } from 'virtual:horizons-ai-readiness';

/** How AI agents in the visitor's browser see a form (WebMCP). */
export type AgentTool = { name: string; description: string };

type AgentToolProps = { toolname?: string; tooldescription?: string };

// The attributes render only on published sites whose owner has AI readiness on, never in the preview.
export function agentToolProps(agentTool?: AgentTool): AgentToolProps {
	return aiReadinessEnabled && agentTool ? { toolname: agentTool.name, tooldescription: agentTool.description } : {};
}

// Agents see every field of a WebMCP form; filling the honeypot silently drops the message.
export const agentHoneypotProps: { toolparamdescription?: string } = aiReadinessEnabled
	? { toolparamdescription: 'Always leave empty.' }
	: {};
