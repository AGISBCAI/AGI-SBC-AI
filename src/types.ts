export type TabKey = 'terminal' | 'agent' | 'lab' | 'plugins' | 'events';

export interface LabNote {
  id: number;
  title: string;
  body: string;
  created_at: string;
}

export interface PluginItem {
  id: string;
  name: string;
  scope: string;
  enabled: boolean;
  network: boolean;
  filesystem: boolean;
  shell: boolean;
  telemetry: boolean;
}

export interface AuditEvent {
  id: string;
  time: string;
  module: string;
  level: 'INFO' | 'WARN' | 'LOCK';
  message: string;
}
