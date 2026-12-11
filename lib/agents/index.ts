import { printMaster } from './printMaster';
import { reader } from './reader';
import { settings } from './settings';
import type { AgentDef } from './types';

export { printMaster, reader, settings };
export type { AgentDef, CustomTool } from './types';
export const agentDefs: Record<'printMaster' | 'reader' | 'settings', AgentDef> = { printMaster, reader, settings };
