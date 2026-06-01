const KEYWORD_EMOJI: Array<[string, string]> = [
  ['bike', '🏍'],
  ['riding', '🏍'],
  ['motor', '🏍'],
  ['navigation', '📍'],
  ['gps', '📍'],
  ['map', '📍'],
  ['delivery', '📦'],
  ['warehouse', '📦'],
  ['packing', '📦'],
  ['driving', '🚗'],
  ['driver', '🚗'],
  ['car', '🚗'],
  ['electrician', '⚡'],
  ['wiring', '⚡'],
  ['plumb', '🔧'],
  ['weld', '🔧'],
  ['cook', '👨‍🍳'],
  ['kitchen', '👨‍🍳'],
  ['clean', '🧹'],
  ['housekeep', '🧹'],
  ['security', '🛡️'],
  ['guard', '🛡️'],
  ['sales', '💼'],
  ['retail', '🛒'],
  ['computer', '💻'],
  ['software', '💻'],
  ['data', '📊'],
  ['excel', '📊'],
  ['english', '🗣️'],
  ['hindi', '🗣️'],
  ['customer', '🤝'],
  ['call', '📞'],
  ['phone', '📞'],
]

export function skillEmoji(skillName: string): string {
  const lower = skillName.trim().toLowerCase()
  for (const [keyword, emoji] of KEYWORD_EMOJI) {
    if (lower.includes(keyword)) return emoji
  }
  return '✦'
}

export function getProfileInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}
