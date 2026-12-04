import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GA_CONFIG, GA_MEASUREMENT_ID } from './analytics';

test('the archive uses the snd.org GA4 property and its config', () => {
	assert.equal(GA_MEASUREMENT_ID, 'G-7SEJ3WYJSH');
	assert.equal(GA_CONFIG.forceSSL, true);
	assert.equal(GA_CONFIG.link_attribution, true);
});
