/** First line after the YAML frontmatter, or 0 without frontmatter. */
export function body_start(lines: readonly string[]): number {
	if (lines[0]?.trimEnd() !== '---') return 0;
	for (let i = 1; i < lines.length; i++) {
		const line = lines[i]!.trimEnd();
		if (line === '---' || line === '...') return i + 1;
	}
	return 0;
}
