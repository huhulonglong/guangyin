export function normalizeLooseLabel(value: string): string {
  return value.trim().replace(/\s+/g, '')
}

export function sameLooseLabel(a: string, b: string): boolean {
  return normalizeLooseLabel(a) === normalizeLooseLabel(b)
}

export function uniqueLooseList(values: string[]): string[] {
  const result: string[] = []
  for (const value of values.map(v => v.trim()).filter(Boolean)) {
    if (!result.some(item => sameLooseLabel(item, value))) {
      result.push(value)
    }
  }
  return result
}

export function toggleLooseListValue(values: string[], target: string): string[] {
  const idx = values.findIndex(item => sameLooseLabel(item, target))
  if (idx >= 0) {
    return values.filter((_, index) => index !== idx)
  }
  return uniqueLooseList([...values, target])
}

export function splitListInput(input: string): string[] {
  return uniqueLooseList(input.split(/[\n,，、;；]+/).map(value => value.trim()).filter(Boolean))
}
