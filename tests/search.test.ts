import { describe, expect, it } from 'vitest';
import { matchesQuery } from '../src/model/search';

describe('matchesQuery', () => {
	it('matches a case-insensitive substring', () => {
		expect(matchesQuery('Customer Note', 'note')).toBe(true);
		expect(matchesQuery('Customer Note', 'CUSTOMER')).toBe(true);
		expect(matchesQuery('客户表', '客户')).toBe(true);
	});

	it('does not match when the text lacks the needle', () => {
		expect(matchesQuery('Customer', 'invoice')).toBe(false);
	});

	it('treats an empty or whitespace query as matching nothing', () => {
		expect(matchesQuery('Customer', '')).toBe(false);
		expect(matchesQuery('Customer', '   ')).toBe(false);
	});

	it('trims the query before matching', () => {
		expect(matchesQuery('Customer', '  tomer ')).toBe(true);
	});
});
