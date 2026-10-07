// The prefix makes locally generated IDs recognizable in backups and
// troubleshooting.
export function makeId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
