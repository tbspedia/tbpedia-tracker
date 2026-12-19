// FORK(tbspedia): rename events to tbpedia-tracker
import 'obsidian';

declare module 'obsidian' {
	interface Workspace {
		on(
			name: 'tbpedia-tracker:refresh',
			callback: () => void
		): EventRef;

		on(
			name: 'tbpedia-tracker-setting:refresh',
			callback: () => void
		): EventRef;
	}
}
// END FORK
