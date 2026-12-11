import { load } from 'js-yaml'

export interface ParsedSkill {
  body: string
  description?: string
  name?: string
}

const asTrimmedString = (value: unknown) =>
  typeof value === 'string' ? value.trim() : undefined

export const stripLeadingHeading = (body: string): string => {
  const match = body.match(/^\s*# [^\n]*\n*/)
  return match ? body.slice(match[0].length) : body
}

export const parseSkillFrontmatter = (raw: string): ParsedSkill => {
  const normalized = raw.replaceAll('\r\n', '\n')
  const match = /^---\n([\s\S]*?)^---(?:\n|$)/m.exec(normalized)
  if (!match || match.index !== 0) return { body: raw }
  const head = match[1] ?? ''
  const body = normalized.slice(match[0].length).replace(/^\n+/, '')

  let fields: Record<string, unknown> = {}
  try {
    const parsed = load(head)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      fields = parsed as Record<string, unknown>
    }
  } catch {
    return { body }
  }

  return {
    name: asTrimmedString(fields.name),
    description: asTrimmedString(fields.description),
    body,
  }
}
