import { parseAwards } from './awards';
import { tableDecision } from './airtable-tables';
import {
	competitionFor,
	correctedClassification,
	loadCorrectedSheet,
	sheetFields
} from '../category-sheet';
import { classifyCategory } from './categories';
import { parseCreditLine } from './credits';
import { awardForceKey } from './award-force';
import {
	applyClassification,
	finishRecord,
	type SourceAsset,
	type SubmissionRecord
} from './record';
import { attachmentPreviews, isWorkAttachmentField } from './images';
import { asText, asUrl, column, isBlank } from './text';

export type AirtableDump = {
	baseName: string;
	tableName: string;
	records: AirtableRecord[];
};

export type AirtableRecord = {
	id: string;
	fields: Record<string, unknown>;
};

export function fromAirtableDump(
	dump: AirtableDump,
	options: { includeOverlaps?: boolean } = {}
): { records: SubmissionRecord[]; assets: SourceAsset[]; skipped?: string } {
	const decision = tableDecision(dump.tableName, dump.baseName);
	if (decision.hardRefuse || (!decision.load && !options.includeOverlaps)) {
		return { records: [], assets: [], skipped: `${dump.tableName}: ${decision.reason}` };
	}
	const origin = `airtable:${dump.baseName}/${dump.tableName}`;
	const records: SubmissionRecord[] = [];
	const assets: SourceAsset[] = [];
	for (const record of dump.records) {
		const built = fromAirtableRecord(record, dump, decision.year, decision.platformDefault, origin);
		if (!built) continue;
		records.push(built.record);
		assets.push(...built.assets);
	}
	return { records, assets };
}

/** Map an MCP record that is keyed by field id onto field names. */
export function fieldsByName(
	cellValuesByFieldId: Record<string, unknown>,
	idToName: Record<string, string>
): Record<string, unknown> {
	const fields: Record<string, unknown> = {};
	for (const [id, value] of Object.entries(cellValuesByFieldId)) {
		fields[idToName[id] ?? id] = value;
	}
	return fields;
}

function fromAirtableRecord(
	record: AirtableRecord,
	dump: AirtableDump,
	tableYear: number | null,
	platformDefault: string | null,
	origin: string
): { record: SubmissionRecord; assets: SourceAsset[] } | null {
	const fields = record.fields;
	const title = airtableTitle(fields);
	if (!title) return null;

	const entryId = asText(column(fields, 'Entry ID'));
	const publication = asText(column(fields, 'Publication'));
	const company = asText(column(fields, 'Company Publication', 'Company publication'));
	const year = tableYear ?? yearFromFields(fields);
	const parent = column(fields, 'Parent category', 'Parent Category', 'General Category Name');
	const category = column(
		fields,
		'Category',
		'Specific Category Name',
		'Specific Category',
		'Category Number',
		'General Category Name'
	);
	const subcategory = column(fields, 'Subcategory');
	const platformDetail = column(fields, 'Platform - all', 'Print options');
	const classified = classifyCategory({
		year,
		parent,
		category,
		subcategory,
		platform: column(fields, 'Platform', 'Platform - all'),
		platformDefault
	});
	const corrected = correctedClassification(
		loadCorrectedSheet(),
		{
			year,
			competition: competitionFor({
				year,
				tableName: dump.tableName,
				baseName: dump.baseName,
				platformDefault
			}),
			parent: asText(parent),
			category: asText(category),
			subcategory: asText(subcategory),
			platformDetail: asText(platformDetail)
		},
		classified
	);
	const links = [...linkAssets(fields), ...markdownLinks(fields), ...workPreviews(fields)];
	const sourceKey = entryId ? awardForceKey(entryId) : `at-${record.id}`;
	const assets = links.map((asset, index) => ({ ...asset, sourceKey, origin, sortOrder: index }));
	const citation = textOrNull(column(fields, 'Medal Notes', 'Judges Comments', 'Citation'));
	const awards = parseAwards(
		[column(fields, 'Award'), column(fields, 'Tags'), ...worldsBestHonors(fields)]
			.flat()
			.filter((value) => value != null)
	);

	return {
		assets,
		record: finishRecord({
			sourceKey,
			source: 'airtable',
			origin,
			year,
			contest: contestFromTable(dump.tableName),
			title,
			publication: publication || company,
			companyPublication: company || null,
			awards,
			description: null,
			citation,
			url: links.find((link) => link.kind === 'url')?.locator ?? null,
			credits: creditsFrom(fields),
			country: textOrNull(column(fields, 'Country', 'Country2')),
			orgSize: null,
			emergingDesigner: false,
			entryStatus: null,
			moderationStatus: null,
			...applyClassification({
				...classified,
				category: corrected.category,
				subcategory: corrected.subcategory,
				discipline: corrected.discipline,
				platform: corrected.platform,
				topic: corrected.topic
			}),
			...sheetFields(corrected.sheet)
		})
	};
}

function airtableTitle(fields: Record<string, unknown>) {
	const headline = asText(column(fields, 'Headline', 'Name'));
	if (headline && !markdownLink(headline)) return headline;
	const entry = asText(column(fields, 'Entry'));
	if (entry && !markdownLink(entry)) return entry;
	return markdownLink(headline)?.label || markdownLink(entry)?.label || headline;
}

function markdownLink(value: string) {
	const match = value.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
	if (!match) return null;
	return { label: match[1].trim(), url: match[2] };
}

function markdownLinks(
	fields: Record<string, unknown>
): Omit<SourceAsset, 'sourceKey' | 'origin' | 'sortOrder'>[] {
	const assets: Omit<SourceAsset, 'sourceKey' | 'origin' | 'sortOrder'>[] = [];
	for (const key of ['Entry', 'Headline', 'Name']) {
		const linked = markdownLink(asText(column(fields, key)));
		if (!linked) continue;
		assets.push(urlAsset(key, linked.url));
	}
	return assets;
}

function worldsBestHonors(fields: Record<string, unknown>): string[] {
	const honors: string[] = [];
	for (const [key, value] of Object.entries(fields)) {
		if (!/world.?s best designed/i.test(key) || /from /i.test(key)) continue;
		const text = asText(value);
		if (!text || /^(no|false|n\/a|none)$/i.test(text)) continue;
		honors.push(/finalist/i.test(text) ? "World's Best Designed Finalist" : "World's Best");
	}
	return honors;
}

function yearFromFields(fields: Record<string, unknown>) {
	const published = asText(column(fields, 'Work published in'));
	if (/^\d{4}$/.test(published)) return Number(published);
	for (const key of Object.keys(fields)) {
		if (/^\d{4}$/.test(key) && !isBlank(fields[key])) return Number(key);
	}
	return null;
}

function contestFromTable(tableName: string) {
	const snd = tableName.match(/SND\s*(\d+)/i);
	return snd ? `SND${snd[1]}` : null;
}

function creditsFrom(fields: Record<string, unknown>) {
	const line = parseCreditLine(column(fields, 'Credits'));
	if (line.length) return line;
	const first = asText(column(fields, 'First Name', 'First Name1'));
	const last = asText(column(fields, 'Last Name', 'Last Name1'));
	const name = [first, last].filter(Boolean).join(' ');
	return name ? [{ name, role: '' }] : [];
}

function workPreviews(
	fields: Record<string, unknown>
): Omit<SourceAsset, 'sourceKey' | 'origin' | 'sortOrder'>[] {
	const assets: Omit<SourceAsset, 'sourceKey' | 'origin' | 'sortOrder'>[] = [];
	for (const [key, value] of Object.entries(fields)) {
		if (!isWorkAttachmentField(key)) continue;
		for (const preview of attachmentPreviews(value)) {
			assets.push({
				kind: 'expiring-download',
				label: 'Attachment',
				filename: preview.filename,
				mediaType: preview.mediaType,
				byteSize: null,
				locator: preview.locator,
				expiresHours: 2
			});
		}
	}
	return assets;
}

function linkAssets(
	fields: Record<string, unknown>
): Omit<SourceAsset, 'sourceKey' | 'origin' | 'sortOrder'>[] {
	const assets: Omit<SourceAsset, 'sourceKey' | 'origin' | 'sortOrder'>[] = [];
	const seen = new Set<string>();
	for (const [key, value] of Object.entries(fields)) {
		if (!/url/i.test(key)) continue;
		for (const url of urlsIn(value)) {
			if (seen.has(url)) continue;
			seen.add(url);
			assets.push(urlAsset(key, url));
		}
	}
	return assets;
}

function urlsIn(value: unknown): string[] {
	if (Array.isArray(value)) return value.flatMap((item) => urlsIn(item));
	const url = asUrl(value);
	if (url) return [url];
	const text = asText(value);
	const found = text.match(/https?:\/\/[^\s)]+/g);
	return found ?? [];
}

function urlAsset(
	label: string,
	locator: string
): Omit<SourceAsset, 'sourceKey' | 'origin' | 'sortOrder'> {
	const expiring = /airtableusercontent|awardsplatform/i.test(locator);
	return {
		kind: expiring ? 'expiring-download' : 'url',
		label,
		filename: null,
		mediaType: null,
		byteSize: null,
		locator,
		expiresHours: expiring ? 48 : null
	};
}

function textOrNull(value: unknown) {
	const text = asText(value);
	return isBlank(text) ? null : text;
}
