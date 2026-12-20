import CalendarHeatmap from '../calendar-heatmap/index.js';

export function registerHeatmapLanguages(): void {
	const languages = CalendarHeatmap.languages;
	if (!languages) return;

	languages.nl = {
		locale: 'nl-NL',
		legend: { less: 'Minder', more: 'Meer' },
		tooltip: (value: number, date: string) => `${date}: ${value}`,
	};
	languages.sv = {
		locale: 'sv-SE',
		legend: { less: 'Mindre', more: 'Mer' },
		tooltip: (value: number, date: string) => `${date}: ${value}`,
	};
	languages.vi = {
		locale: 'vi-VN',
		legend: { less: 'Ít hơn', more: 'Nhiều hơn' },
		tooltip: (value: number, date: string) => `${date}: ${value}`,
	};
	languages.id = {
		locale: 'id-ID',
		legend: { less: 'Sedikit', more: 'Banyak' },
		tooltip: (value: number, date: string) => `${date}: ${value}`,
	};
	languages.th = {
		locale: 'th-TH-u-ca-gregory',
		legend: { less: 'น้อย', more: 'มาก' },
		tooltip: (value: number, date: string) => `${date}: ${value}`,
	};
	languages.bo = {
		locale: 'bo',
		legend: { less: 'ཉུང་བ།', more: 'མང་བ།' },
		weekdays: ['ཉི་མ་', 'ཟླ་བ་', 'མིག་དམར་', 'ལྷག་པ་', 'ཕུར་བུ་', 'པ་སངས་', 'སྤེན་པ་'],
		tooltip: (value: number, date: string) => `${date}：${value}`,
	};
}
