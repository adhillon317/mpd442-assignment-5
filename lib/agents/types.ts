export interface CustomTool {
  type: 'custom';
  name: string;
  description: string;
  input_schema: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
}
export interface AgentDef {
  name: string;
  model: string;
  system: string;
  tools: CustomTool[];
}
