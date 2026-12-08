/**
 * Turn one row of the 2020–2025 category sheet into the labels a person can check.
 * The sheet is one row per class, not one row per winning entry.
 */

export type CategorySheetRow = {
	season: string;
	competition: string;
	parent_category: string;
	category: string;
	discipline: string;
	platform: string;
	unit: string;
	topic: string;
};

export type RemappedCategory = {
	year: string;
	competition: string;
	category: string;
	category_short_display: string;
	subcategory: string;
	design_discipline: string;
	platform: string;
	topic: string;
	topic_display: string;
	source_parent_category: string;
	source_category: string;
	source_discipline: string;
	source_platform: string;
	source_unit: string;
	source_topic: string;
};

const TOPIC_DISPLAY: Record<string, string> = {
	general: 'General',
	sports: 'Sports',
	features_arts: 'Features & arts',
	business: 'Business',
	international: 'International',
	politics_elections: 'Politics & elections',
	local_regional: 'Local & regional issues',
	science_environment: 'Science & environment',
	health: 'Health',
	opinion: 'Opinion',
	social_issues: 'Social issues',
	investigative: 'Investigative',
	national: 'National',
	lifestyle: 'Lifestyle'
};

export function remapCategoryRow(row: CategorySheetRow): RemappedCategory {
	const category = categoryName(row.parent_category);
	return {
		year: row.season.trim(),
		competition: cleanSpaces(row.competition),
		category,
		category_short_display: shortDisplay(category),
		subcategory: subcategoryName(row.category, category),
		design_discipline: row.discipline.trim(),
		platform: row.platform.trim(),
		topic: row.topic.trim(),
		topic_display: topicDisplay(row.topic),
		source_parent_category: row.parent_category,
		source_category: row.category,
		source_discipline: row.discipline,
		source_platform: row.platform,
		source_unit: row.unit,
		source_topic: row.topic
	};
}

export function topicDisplay(topic: string): string {
	const key = topic.trim();
	if (!key) return '';
	if (TOPIC_DISPLAY[key]) return TOPIC_DISPLAY[key];
	const words = key.split('_').filter(Boolean);
	if (!words.length) return '';
	const [first, ...rest] = words;
	return [capitalize(first), ...rest].join(' ');
}

/** Drop a leading "Category 10Ja - ", "7e. ", or "3p: " code. */
export function stripLeadingCode(value: string): string {
	let text = cleanSpaces(value);
	text = text.replace(/^category\s+\d+[a-z]*\s*-\s*/i, '');
	text = text.replace(/^\d+[a-z]*\.\s*/i, '');
	text = text.replace(/^\d+[a-z]*:\s*/i, '');
	// "1a Front Page" has a code and a space, and no period.
	text = text.replace(/^\d+[a-z]*\s+(?=[A-Za-z])/, '');
	return text.trim();
}

function categoryName(parent: string): string {
	let text = stripLeadingCode(parent);
	text = text.replace(/\s*\(multiple urls\)\s*$/i, '').trim();
	return spell(text);
}

function shortDisplay(category: string): string {
	const colon = category.indexOf(':');
	const text = colon > 0 ? category.slice(colon + 1).trim() : category;
	return singularize(text || category);
}

function subcategoryName(rawCategory: string, parent: string): string {
	let text = spell(stripLeadingCode(rawCategory));
	text = unwrap(text);
	const colon = text.indexOf(':');
	if (colon > 0) {
		const left = text.slice(0, colon).trim();
		const right = text.slice(colon + 1).trim();
		if (right && similar(left, parent)) text = unwrap(right);
	}
	const parentLower = parent.toLowerCase();
	if (parentLower && text.toLowerCase().startsWith(parentLower)) {
		const rest = unwrap(text.slice(parent.length).replace(/^[\s:-]+/, ''));
		if (rest) text = rest;
	}
	return text.trim();
}

function similar(left: string, parent: string): boolean {
	const a = norm(left);
	const b = norm(parent);
	if (!a || !b) return false;
	if (a === b) return true;
	const parentWords = b.split(' ');
	const leftWords = a.split(' ').filter(Boolean);
	return (
		leftWords.length > 0 &&
		leftWords.every((word) =>
			parentWords.some(
				(parentWord) => parentWord === word || (word.length >= 4 && parentWord.startsWith(word))
			)
		)
	);
}

function norm(value: string): string {
	let text = value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
	text = text.replace(/\binfogfx\b/g, 'information graphics');
	text = text.replace(/\binfographics\b/g, 'information graphics');
	text = text.replace(/\binfographic\b/g, 'information graphics');
	text = text.replace(/\billustrations\b/g, 'illustration');
	text = text.replace(/\bportfolios\b/g, 'portfolio');
	return text.replace(/\s+/g, ' ').trim();
}

function unwrap(value: string): string {
	const match = value.match(/^\((.*)\)$/);
	return match ? match[1].trim() : value.trim();
}

function spell(value: string): string {
	return cleanSpaces(value).replace(/World's Best-Designed/g, "World's Best Designed");
}

function singularize(value: string): string {
	return value
		.replace(/\bPortfolios\b/g, 'Portfolio')
		.replace(/\bInfographics\b/g, 'Infographic')
		.replace(/\bIllustrations\b/g, 'Illustration');
}

function capitalize(value: string): string {
	return value ? value[0].toUpperCase() + value.slice(1) : '';
}

function cleanSpaces(value: string): string {
	return value
		.replace(/[\u00a0\u2000-\u200b\u202f\u205f\u3000]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}
