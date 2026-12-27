import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import * as SQLite from 'expo-sqlite';
import {
  Activity,
  Bot,
  CheckCircle2,
  FlaskConical,
  PauseCircle,
  PlayCircle,
  Plug,
  Send,
  ShieldAlert,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const THEME = {
  bg: '#090D16',
  surface: '#111827',
  surfaceAlt: '#172033',
  border: '#23304A',
  accent: '#38BDF8',
  accentSoft: 'rgba(56, 189, 248, 0.14)',
  text: '#F8FAFC',
  muted: '#94A3B8',
  ok: '#22C55E',
  warn: '#F59E0B',
  danger: '#EF4444',
};

type TabKey = 'terminal' | 'agent' | 'lab' | 'plugins' | 'events';

interface LabNote {
  id: number;
  title: string;
  body: string;
  created_at: string;
}

interface PluginItem {
  id: string;
  name: string;
  scope: string;
  enabled: boolean;
  network: boolean;
  filesystem: boolean;
  shell: boolean;
  telemetry: boolean;
}

interface AuditEvent {
  id: string;
  time: string;
  module: string;
  level: 'INFO' | 'WARN' | 'LOCK';
  message: string;
}

const INITIAL_PLUGINS: PluginItem[] = [
  { id: 'net-router', name: 'OmniRoute Bridge', scope: 'LLM Gateway', enabled: true, network: true, filesystem: false, shell: false, telemetry: true },
  { id: 'fs-lab', name: 'Research Vault', scope: 'SQLite & Docs', enabled: true, network: false, filesystem: true, shell: false, telemetry: false },
  { id: 'sh-exec', name: 'Termux Runner', scope: 'Local Shell', enabled: false, network: false, filesystem: true, shell: true, telemetry: false },
];

export default function App() {
  const [tab, setTab] = useState<TabKey>('terminal');
  const [paused, setPaused] = useState(false);

  // Terminal state
  const [cmdInput, setCmdInput] = useState('');
  const [termLogs, setTermLogs] = useState<string[]>([
    '[SYS] AGI-SBC Owner Console v1.0 ready.',
    '[SYS] Local Pause Control: ACTIVE (safe mode).',
  ]);
  const quickChips = ['status', 'agents --ps', 'vault --count', 'audit --tail'];

  // Agent state
  const [agentProgress, setAgentProgress] = useState(68);
  const [latencyMs, setLatencyMs] = useState(142);

  // SQLite Research Lab
  const dbRef = useRef<SQLite.SQLiteDatabase | null>(null);
  const [notes, setNotes] = useState<LabNote[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  // Plugins & Events
  const [plugins, setPlugins] = useState<PluginItem[]>(INITIAL_PLUGINS);
  const [events, setEvents] = useState<AuditEvent[]>([
    { id: '1', time: '05:33', module: 'PAUSE', level: 'INFO', message: 'Local governance guard initialized.' },
    { id: '2', time: '05:33', module: 'DB', level: 'INFO', message: 'agi_sbc_lab.db mounted.' },
  ]);

  const pushEvent = (module: string, level: AuditEvent['level'], message: string) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setEvents((prev) => [{ id: `${Date.now()}-${Math.random()}`, time, module, level, message }, ...prev.slice(0, 39)]);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      const db = await SQLite.openDatabaseAsync('agi_sbc_lab.db');
      dbRef.current = db;
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS lab_notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `);
      const rows = await db.getAllAsync<LabNote>('SELECT * FROM lab_notes ORDER BY id DESC');
      if (mounted) setNotes(rows);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setAgentProgress((p) => (p >= 100 ? 18 : p + 4));
      setLatencyMs(115 + Math.floor(Math.random() * 85));
    }, 2500);
    return () => clearInterval(timer);
  }, [paused]);

  const togglePause = (next: boolean) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPaused(next);
    pushEvent('PAUSE', next ? 'LOCK' : 'INFO', next ? 'All autonomous execution paused by owner.' : 'Execution resumed.');
  };

  const runCommand = (raw?: string) => {
    const command = (raw ?? cmdInput).trim();
    if (!command) return;
    if (paused && command !== 'status') {
      setTermLogs((prev) => [...prev, `$ ${command}`, '[LOCK] Blocked: Local Pause Control is ON.']);
      pushEvent('TERM', 'LOCK', `Blocked command "${command}" while paused.`);
      setCmdInput('');
      return;
    }
    const response =
      command === 'status'
        ? `[OK] state=${paused ? 'PAUSED' : 'RUNNING'} notes=${notes.length} plugins=${plugins.filter((p) => p.enabled).length}`
        : command === 'agents --ps'
        ? `[AGENT] planner-01 (${agentProgress}%) | latency=${latencyMs}ms`
        : command === 'vault --count'
        ? `[VAULT] ${notes.length} persistent note(s) in agi_sbc_lab.db`
        : `[EXEC] "${command}" queued.`;
    setTermLogs((prev) => [...prev, `$ ${command}`, response]);
    pushEvent('TERM', 'INFO', `Executed: ${command}`);
    setCmdInput('');
  };

  const addNote = async () => {
    if (!noteTitle.trim() || !noteBody.trim() || !dbRef.current) return;
    const createdAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
    await dbRef.current.runAsync(
      'INSERT INTO lab_notes (title, body, created_at) VALUES (?, ?, ?)',
      noteTitle.trim(),
      noteBody.trim(),
      createdAt
    );
    const rows = await dbRef.current.getAllAsync<LabNote>('SELECT * FROM lab_notes ORDER BY id DESC');
    setNotes(rows);
    setNoteTitle('');
    setNoteBody('');
    pushEvent('LAB', 'INFO', `Saved note: ${noteTitle.trim()}`);
  };

  const deleteNote = async (id: number) => {
    if (!dbRef.current) return;
    await dbRef.current.runAsync('DELETE FROM lab_notes WHERE id = ?', id);
    const rows = await dbRef.current.getAllAsync<LabNote>('SELECT * FROM lab_notes ORDER BY id DESC');
    setNotes(rows);
    pushEvent('LAB', 'WARN', `Deleted note #${id}`);
  };

  const togglePluginPerm = (id: string, field: keyof Pick<PluginItem, 'enabled' | 'network' | 'filesystem' | 'shell' | 'telemetry'>) => {
    setPlugins((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: !item[field] };
        pushEvent('PLUGIN', 'WARN', `${item.name}: ${field} -> ${updated[field] ? 'ON' : 'OFF'}`);
        return updated;
      })
    );
  };

  const activePluginCount = useMemo(() => plugins.filter((p) => p.enabled).length, [plugins]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />

      {/* Header + Pause Control */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>AGI-SBC</Text>
          <Text style={styles.subBrand}>Owner Console • {activePluginCount} Plugins Active</Text>
        </View>
        <TouchableOpacity
          onPress={() => togglePause(!paused)}
          style={[styles.pauseBtn, paused ? styles.pauseBtnActive : styles.pauseBtnLive]}
        >
          {paused ? <PlayCircle size={16} color="#090D16" /> : <PauseCircle size={16} color={THEME.accent} />}
          <Text style={[styles.pauseText, paused && { color: '#090D16' }]}>
            {paused ? 'PAUSED' : 'PAUSE'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 28 }}>
        {tab === 'terminal' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>AGI Terminal</Text>
            <View style={styles.chipRow}>
              {quickChips.map((chip) => (
                <TouchableOpacity key={chip} style={styles.chip} onPress={() => runCommand(chip)}>
                  <Text style={styles.chipText}>{chip}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.consoleBox}>
              {termLogs.map((line, i) => (
                <Text key={i} style={styles.consoleLine}>{line}</Text>
              ))}
            </View>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Enter command..."
                placeholderTextColor={THEME.muted}
                value={cmdInput}
                onChangeText={setCmdInput}
                onSubmitEditing={() => runCommand()}
              />
              <TouchableOpacity style={styles.sendBtn} onPress={() => runCommand()}>
                <Send size={18} color="#090D16" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {tab === 'agent' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>AGI Agent Monitor</Text>
            <View style={styles.metricRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>State</Text>
                <Text style={[styles.metricValue, { color: paused ? THEME.warn : THEME.ok }]}>
                  {paused ? 'PAUSED' : 'RUNNING'}
                </Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Latency</Text>
                <Text style={styles.metricValue}>{latencyMs} ms</Text>
              </View>
            </View>
            <Text style={styles.mutedText}>Job Progress: {agentProgress}%</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${agentProgress}%` }]} />
            </View>
          </View>
        )}

        {tab === 'lab' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Research Lab (SQLite)</Text>
            <TextInput
              style={[styles.input, { marginBottom: 8 }]}
              placeholder="Note title"
              placeholderTextColor={THEME.muted}
              value={noteTitle}
              onChangeText={setNoteTitle}
            />
            <TextInput
              style={[styles.input, { marginBottom: 10, minHeight: 72 }]}
              placeholder="Write research note..."
              placeholderTextColor={THEME.muted}
              multiline
              value={noteBody}
              onChangeText={setNoteBody}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={addNote}>
              <Text style={styles.primaryBtnText}>Save to agi_sbc_lab.db</Text>
            </TouchableOpacity>

            {notes.map((n) => (
              <View key={n.id} style={styles.noteCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.noteTitle}>{n.title}</Text>
                  <Text style={styles.noteBody}>{n.body}</Text>
                  <Text style={styles.noteDate}>{n.created_at}</Text>
                </View>
                <TouchableOpacity onPress={() => deleteNote(n.id)}>
                  <Trash2 size={18} color={THEME.danger} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {tab === 'plugins' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Plugins & Permissions</Text>
            {plugins.map((p) => (
              <View key={p.id} style={styles.pluginCard}>
                <View style={styles.pluginHead}>
                  <View>
                    <Text style={styles.noteTitle}>{p.name}</Text>
                    <Text style={styles.noteDate}>{p.scope}</Text>
                  </View>
                  <Switch value={p.enabled} onValueChange={() => togglePluginPerm(p.id, 'enabled')} />
                </View>
                <View style={styles.permGrid}>
                  {(['network', 'filesystem', 'shell', 'telemetry'] as const).map((perm) => (
                    <TouchableOpacity
                      key={perm}
                      style={[styles.permChip, p[perm] && styles.permChipActive]}
                      onPress={() => togglePluginPerm(p.id, perm)}
                    >
                      <Text style={[styles.permText, p[perm] && { color: THEME.accent }]}>
                        {perm.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'events' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Audit Event Feed</Text>
            {events.map((ev) => (
              <View key={ev.id} style={styles.eventRow}>
                <CheckCircle2
                  size={16}
                  color={ev.level === 'LOCK' ? THEME.danger : ev.level === 'WARN' ? THEME.warn : THEME.ok}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.noteTitle}>
                    [{ev.time}] {ev.module} • {ev.level}
                  </Text>
                  <Text style={styles.noteBody}>{ev.message}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.tabBar}>
        {[
          { key: 'terminal', label: 'Term', Icon: TerminalIcon },
          { key: 'agent', label: 'Agent', Icon: Bot },
          { key: 'lab', label: 'Lab', Icon: FlaskConical },
          { key: 'plugins', label: 'Plugins', Icon: Plug },
          { key: 'events', label: 'Audit', Icon: Activity },
        ].map(({ key, label, Icon }) => {
          const active = tab === key;
          return (
            <TouchableOpacity key={key} style={styles.tabItem} onPress={() => setTab(key as TabKey)}>
              <Icon size={20} color={active ? THEME.accent : THEME.muted} />
              <Text style={[styles.tabLabel, active && { color: THEME.accent }]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: THEME.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    backgroundColor: THEME.surface,
  },
  brand: { color: THEME.text, fontSize: 20, fontWeight: '800', letterSpacing: 0.6 },
  subBrand: { color: THEME.muted, fontSize: 12, marginTop: 2 },
  pauseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  pauseBtnLive: { backgroundColor: THEME.accentSoft, borderColor: THEME.accent },
  pauseBtnActive: { backgroundColor: THEME.warn, borderColor: THEME.warn },
  pauseText: { color: THEME.accent, fontWeight: '700', fontSize: 12 },
  body: { flex: 1, padding: 14 },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  cardTitle: { color: THEME.text, fontSize: 16, fontWeight: '700', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { backgroundColor: THEME.surfaceAlt, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: THEME.border },
  chipText: { color: THEME.accent, fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  consoleBox: {
    backgroundColor: '#05080F',
    borderRadius: 12,
    padding: 12,
    minHeight: 190,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 10,
  },
  consoleLine: { color: '#CBD5E1', fontSize: 12, marginBottom: 6, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: THEME.surfaceAlt,
    color: THEME.text,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  sendBtn: {
    backgroundColor: THEME.accent,
    borderRadius: 10,
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  metricBox: { flex: 1, backgroundColor: THEME.surfaceAlt, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: THEME.border },
  metricLabel: { color: THEME.muted, fontSize: 12 },
  metricValue: { color: THEME.text, fontSize: 18, fontWeight: '800', marginTop: 4 },
  mutedText: { color: THEME.muted, fontSize: 12, marginBottom: 6 },
  progressTrack: { height: 10, backgroundColor: THEME.surfaceAlt, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: THEME.accent },
  primaryBtn: { backgroundColor: THEME.accent, paddingVertical: 12, borderRadius: 10, alignItems: 'center', marginBottom: 14 },
  primaryBtnText: { color: '#090D16', fontWeight: '800' },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.surfaceAlt,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 8,
  },
  noteTitle: { color: THEME.text, fontWeight: '700', fontSize: 14 },
  noteBody: { color: '#CBD5E1', fontSize: 13, marginTop: 2 },
  noteDate: { color: THEME.muted, fontSize: 11, marginTop: 4 },
  pluginCard: {
    backgroundColor: THEME.surfaceAlt,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 10,
  },
  pluginHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  permGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  permChip: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: THEME.border },
  permChipActive: { borderColor: THEME.accent, backgroundColor: THEME.accentSoft },
  permText: { color: THEME.muted, fontSize: 11, fontWeight: '700' },
  eventRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { color: THEME.muted, fontSize: 11, fontWeight: '600' },
});
