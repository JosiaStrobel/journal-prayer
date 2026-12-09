import { describe, expect, it } from 'vitest';
import { audio_mime, audio_targets, is_audio_target, share_text, split_audio_links, text_parts } from './impression_text';

describe('text_parts', () => {
	it('keeps text without links as one part', () => {
		expect(text_parts('Isaiah 41:10')).toEqual([{ kind: 'text', text: 'Isaiah 41:10' }]);
	});
	it('finds wikilinks and audio', () => {
		expect(text_parts('Peace [[Voice/rec 1.webm]] see [[Anna|her]]')).toEqual([
			{ kind: 'text', text: 'Peace ' },
			{ kind: 'link', target: 'Voice/rec 1.webm', label: 'rec 1.webm', audio: true },
			{ kind: 'text', text: ' see ' },
			{ kind: 'link', target: 'Anna', label: 'her', audio: false },
		]);
	});
	it('decodes Markdown links and drops headings', () => {
		expect(text_parts('[x](Voice/rec%201.m4a) [y](Note.md#Top)')).toEqual([
			{ kind: 'link', target: 'Voice/rec 1.m4a', label: 'x', audio: true },
			{ kind: 'text', text: ' ' },
			{ kind: 'link', target: 'Note.md', label: 'y', audio: false },
		]);
	});
});

describe('is_audio_target', () => {
	it('knows audio extensions in any case', () => {
		expect(is_audio_target('a.WEBM')).toBe(true);
		expect(is_audio_target('a.md')).toBe(false);
		expect(is_audio_target('a')).toBe(false);
	});
});

describe('split_audio_links', () => {
	it('takes out audio links and keeps others', () => {
		expect(split_audio_links('Peace [[rec.webm]] for [[Anna]]')).toEqual({
			text: 'Peace for [[Anna]]',
			links: ['[[rec.webm]]'],
		});
	});
	it('handles a text without links', () => {
		expect(split_audio_links(' Hope ')).toEqual({ text: 'Hope', links: [] });
	});
});

describe('share_text', () => {
	it('drops audio links and shows labels of other links', () => {
		expect(share_text('Peace [[rec.webm]] for [[People/Anna|Anna]] and [[Tom]]')).toBe('Peace for Anna and Tom');
	});
});

describe('audio_targets', () => {
	it('lists audio links only', () => {
		expect(audio_targets('A [[a.webm]] [[Note]] [b](b.m4a)')).toEqual(['a.webm', 'b.m4a']);
	});
});

describe('audio_mime', () => {
	it('maps audio extensions and rejects others', () => {
		expect(audio_mime('WEBM')).toBe('audio/webm');
		expect(audio_mime('m4a')).toBe('audio/mp4');
		expect(audio_mime('md')).toBeNull();
	});
});
