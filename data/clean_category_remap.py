"""Applies category, subcategory, discipline, and platform fixes to the 2020-2025 remap CSV."""
import csv
import re
from collections import Counter

CSV_PATH = '/Users/sarachodosh/personal/snd/archive design/category-remap-2020-2025-corrected.csv'

SHORT_DISPLAY_MAP = {
	'Information Graphics': 'Infographics',
	'Product design': 'Product Design',
	'Products': 'Product Design',
	'Platform Design': 'Product Design',
	'Story Page Design': 'Page Design',
	'Story Design': 'Page Design',
	'Story Page': 'Page Design',
	'Inside Page Design': 'Inside Pages',
	'Page elements': 'Page Elements',
	'Page design elements': 'Page Elements',
	'Multimedia elements': 'Multimedia Elements',
	'Use of Multimedia': 'Multimedia Elements',
	'Experimental': 'Experimental Design',
	'Experimental design': 'Experimental Design',
	'Special Topic': 'Special Topics',
	'Local Cover': 'Cover',
	'Sports Cover': 'Cover',
	'Business Cover': 'Cover',
	'Features Cover': 'Cover',
	'Breaking News Cover': 'Cover',
	'Section Design': 'Section',
	'Single Section': 'Section',
	'Multiple Sections': 'Section',
	'Special Section': 'Section',
	'A-Section': 'Section',
	'Sports Section': 'Section',
	'Opinion Section': 'Section',
	'Features Section': 'Section',
	'Individual Portfolio': 'Portfolio',
	'Staff Portfolio': 'Portfolio',
}

SUBCATEGORY_NORM = {
	'Animation design': 'Animation Design',
	'Audio design': 'Audio Design',
	'Breaking news': 'Breaking News',
	'Combination (individual)': 'Combination (Individual)',
	'Combination (staff or team)': 'Combination (Staff or team)',
	'LaPresse: Multiple URL': 'LaPresse: Multiple URLs',
	'Local/Regional': 'Local, Regional',
	'Newsletter design': 'Newsletter Design',
	'Opinions': 'Opinion',
	'Photo page design': 'Photo Page Design',
	'Photo series (multi-day)': 'Photo Series (multi-day)',
	'Photo series (single-day)': 'Photo Series (single-day)',
	'Podcasts design': 'Podcast Design',
	'Podcasts Design': 'Podcast Design',
	'Politics/Elections': 'Politics & Elections',
	'Politics, Elections': 'Politics & Elections',
	'Print: Single Page': 'Print: Single page',
	'Regional/local': 'Regional / Local',
	'Single Graphic (Politics/Elections)': 'Single Graphic (Politics, Elections)',
	'Social media': 'Social Media',
	'Typographic design': 'Typographic Design',
	'Video design': 'Video Design',
}

# 2025 rows where Print:/Social: was stripped even though category does not name the platform
RESTORE_SUB_PREFIX = {
	('2025', '1h. Social Issues', '1h. Social: Single URL'): 'Social: Single URL',
	('2025', '7e. Redesigned Site, App, Homepage or Print Product', '7e. Print: Multiple pages'): 'Print: Multiple pages',
}

DISCIPLINE_FIX = {
	'no_home': 'page_design',
	'thumbnails': 'product',
	'unpublished_student': 'page_design',
	'art_direction|illustration': 'art_direction',
	'worlds_best': '',
	'excluded': '',
}


def normalize_text(value):
	value = value.replace('\u2019', "'").replace('\u2018', "'")
	value = re.sub(r'[\u2000-\u200b\u00a0]', ' ', value)
	return value.strip()


def resolve_platform(r):
	p = r['platform']
	sc = r['source_category']
	cat = r['category']
	sub = r['subcategory']
	comp = r['competition']

	if p in ('FIELD', 'FIELD_MAG_SPLIT'):
		return ''

	# fix mismatched 2025 platforms and Magazine Design > Section Design
	if r['year'] == '2025':
		if sc.endswith('Multiplatform') and p in ('print_newspaper|digital', 'digital'):
			return 'multiplatform'
		if 'Social:' in sc and p == 'digital':
			return 'social'
	if cat == 'Magazine Design' and p == 'print_newspaper':
		return 'print_magazine'

	if p:
		return p

	# fill unambiguous blanks from source_category / competition / subcategory
	if 'Print:' in sc:
		return 'print_magazine' if ('Magazine' in cat or 'Advertorial Magazine' in cat) else 'print_newspaper'
	if 'Digital:' in sc:
		return 'digital'
	if 'Social:' in sc:
		return 'social'
	if sc.endswith('Multiplatform'):
		return 'multiplatform'
	if comp == 'SND print':
		return 'print_magazine' if 'Magazine' in cat else 'print_newspaper'
	if comp == 'SND digital':
		return 'social' if 'social' in sub.lower() else 'digital'
	if 'Social Media' in sub or 'Social Story' in sub:
		return 'social'
	if 'Advertorial Magazine' in sub:
		return 'print_magazine'

	return ''


def clean_row(row):
	r = dict(row)

	# normalize unicode punctuation in category/short/subcategory
	for col in ('category', 'category_short_display', 'subcategory'):
		r[col] = normalize_text(r[col])

	# World's Best category hyphen normalization
	r['category'] = r['category'].replace("World's Best-Designed", "World's Best Designed")

	# subcategory cleanup
	sub = re.sub(r'^LOC:\s*', '', r['subcategory'])
	key = (r['year'], r['source_parent_category'], r['source_category'])
	if key in RESTORE_SUB_PREFIX:
		sub = RESTORE_SUB_PREFIX[key]
	sub = SUBCATEGORY_NORM.get(sub, sub)
	r['subcategory'] = sub

	# category_short_display cleanup (check before clearing worlds_best discipline)
	short = r['category_short_display']
	is_worlds_best = (
		r['design_discipline'] == 'worlds_best'
		or "world's best" in r['source_category'].lower()
		or r['category'] == 'WB + Best in Show'
	)
	if is_worlds_best:
		short = "World's Best"
	elif r['category'] == 'Illustration + Use of Multimedia' and r['design_discipline'] == 'illustration':
		short = 'Illustration'
	else:
		short = SHORT_DISPLAY_MAP.get(short, short)
	r['category_short_display'] = short

	# design_discipline cleanup
	if 'photo series' in r['category'].lower() or 'photo series' in r['subcategory'].lower():
		r['design_discipline'] = 'use_of_photo'
	elif r['design_discipline'] in DISCIPLINE_FIX:
		r['design_discipline'] = DISCIPLINE_FIX[r['design_discipline']]

	# platform cleanup
	r['platform'] = resolve_platform(r)

	return r


def main():
	with open(CSV_PATH, newline='', encoding='utf-8-sig') as f:
		reader = csv.DictReader(f)
		fieldnames = reader.fieldnames
		original = list(reader)

	cleaned = [clean_row(r) for r in original]

	changes = Counter()
	for old, new in zip(original, cleaned):
		for col in fieldnames:
			if old[col] != new[col]:
				changes[col] += 1

	with open(CSV_PATH, 'w', newline='', encoding='utf-8') as f:
		writer = csv.DictWriter(f, fieldnames=fieldnames)
		writer.writeheader()
		writer.writerows(cleaned)

	print(f'Rows processed: {len(cleaned)}')
	print(f'Cells updated by column: {dict(changes)}')
	print(f'Distinct category_short_display: {len(set(r["category_short_display"] for r in original))} -> {len(set(r["category_short_display"] for r in cleaned))}')
	print(f'Distinct subcategory: {len(set(r["subcategory"] for r in original))} -> {len(set(r["subcategory"] for r in cleaned))}')
	print('Unique design_discipline:', Counter(r['design_discipline'] for r in cleaned))
	print('Unique platform:', Counter(r['platform'] for r in cleaned))


if __name__ == '__main__':
	main()
