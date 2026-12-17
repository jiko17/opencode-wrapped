/**
 * Merge every place OpenCode records a skill load:
 *  - toolParts: `session_part` rows for the `skill` tool (current schema)
 *  - embedded: `skill` tool parts stored inline in assistant messages
 *    (history written before `session_part` existed)
 *  - attached: skills attached to a user message (`@skill` mentions)
 *
 * Tool calls are deduplicated by call id across both part storages;
 * each attached mention counts once per message and skill.
 */
export function mergeSkillCounts({ toolParts = [], embedded = [], attached = [] } = {}) {
  const seen = new Set();
  const counts = new Map();

  const add = (rawSkill, key) => {
    const skill = typeof rawSkill === 'string' ? rawSkill.trim() : '';
    if (!skill) return;
    if (key != null) {
      if (seen.has(key)) return;
      seen.add(key);
    }
    counts.set(skill, (counts.get(skill) || 0) + 1);
  };

  for (const row of embedded) {
    if (!row) continue;
    const key = row.callId ? `tool:${row.callId}` : `msg:${row.messageId}:${row.index}`;
    add(row.skill, key);
  }
  for (const row of toolParts) {
    if (!row) continue;
    const key = row.callId ? `tool:${row.callId}` : `part:${row.partId}`;
    add(row.skill, key);
  }
  for (const row of attached) {
    if (!row) continue;
    const key = row.messageId ? `attached:${row.messageId}:${row.skill}` : null;
    add(row.skill, key);
  }

  return [...counts.entries()]
    .map(([skill, calls]) => ({ skill, calls }))
    .sort((a, b) => b.calls - a.calls || a.skill.localeCompare(b.skill));
}
