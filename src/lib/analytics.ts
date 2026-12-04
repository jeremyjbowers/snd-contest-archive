/**
 * Same GA4 property as snd.org. Harvested 4 Dec 2026 from the MonsterInsights
 * tag on https://snd.org/: measurement id G-7SEJ3WYJSH, config
 * `{ forceSSL: true, link_attribution: true }`.
 * Affiliate path labels and the WordPress consent banner stay on snd.org.
 */
export const GA_MEASUREMENT_ID = 'G-7SEJ3WYJSH';

export const GA_CONFIG = {
	forceSSL: true,
	link_attribution: true
} as const;

type Gtag = (...args: unknown[]) => void;

declare global {
	interface Window {
		dataLayer?: unknown[];
		gtag?: Gtag;
	}
}

export function installAnalytics(id: string) {
	if (window.gtag) return;
	window.dataLayer = window.dataLayer || [];
	window.gtag = function gtag(...args: unknown[]) {
		window.dataLayer?.push(args);
	};
	window.gtag('js', new Date());
	window.gtag('config', id, { ...GA_CONFIG, send_page_view: false });
	const script = document.createElement('script');
	script.async = true;
	script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
	document.head.appendChild(script);
}

export function trackPage(id: string) {
	window.gtag?.('event', 'page_view', {
		page_location: location.href,
		page_path: `${location.pathname}${location.search}`,
		send_to: id
	});
}
