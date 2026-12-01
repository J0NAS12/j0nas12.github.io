import { HttpClient } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

type TransportMode = 'Bus' | 'Trolley' | 'Tram';

interface ScheduleDeparture {
  line: string;
  mode: TransportMode;
  destination: string;
  stop: string;
  departureAt: string;
  isRealtime: boolean;
  status: string;
}

interface ScheduleSnapshot {
  stop: string;
  source: string;
  fetchedAt: string;
  refreshIntervalMinutes: number;
  departures: ScheduleDeparture[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDeparture(value: unknown): ScheduleDeparture {
  if (!isRecord(value)) {
    throw new Error('Invalid departure entry in SZKT data.');
  }

  const { line, mode, destination, stop, departureAt, isRealtime, status } = value;
  if (
    typeof line !== 'string' ||
    (mode !== 'Bus' && mode !== 'Trolley' && mode !== 'Tram') ||
    typeof destination !== 'string' ||
    typeof stop !== 'string' ||
    typeof departureAt !== 'string' ||
    Number.isNaN(Date.parse(departureAt)) ||
    typeof isRealtime !== 'boolean' ||
    typeof status !== 'string'
  ) {
    throw new Error('Invalid departure fields in SZKT data.');
  }

  return { line, mode, destination, stop, departureAt, isRealtime, status };
}

function parseSnapshot(value: unknown): ScheduleSnapshot {
  if (!isRecord(value)) {
    throw new Error('Invalid SZKT schedule response.');
  }

  const { stop, source, fetchedAt, refreshIntervalMinutes, departures } = value;
  if (
    typeof stop !== 'string' ||
    typeof source !== 'string' ||
    typeof fetchedAt !== 'string' ||
    Number.isNaN(Date.parse(fetchedAt)) ||
    typeof refreshIntervalMinutes !== 'number' ||
    !Array.isArray(departures)
  ) {
    throw new Error('Invalid SZKT schedule response fields.');
  }

  return {
    stop,
    source,
    fetchedAt,
    refreshIntervalMinutes,
    departures: departures.map(parseDeparture),
  };
}

@Component({
  imports: [],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly destroyRef = inject(DestroyRef);
  private readonly http = inject(HttpClient);
  private refreshing = false;
  private readonly now = signal(new Date());
  protected readonly snapshot = signal<ScheduleSnapshot | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly currentTime = computed(() => this.formatTime(this.now()));
  protected readonly departures = computed(() => {
    const now = this.now().getTime();
    return (this.snapshot()?.departures ?? []).filter(
      (departure) => Date.parse(departure.departureAt) > now,
    );
  });
  protected readonly lastUpdated = computed(() => {
    const fetchedAt = this.snapshot()?.fetchedAt;
    return fetchedAt ? this.formatTime(new Date(fetchedAt)) : null;
  });
  protected readonly isStale = computed(() => {
    const snapshot = this.snapshot();
    return snapshot
      ? this.now().getTime() - Date.parse(snapshot.fetchedAt) >
          snapshot.refreshIntervalMinutes * 2 * 60_000
      : false;
  });

  constructor() {
    this.refreshSchedule();
    const clockTimer = setInterval(() => this.now.set(new Date()), 60_000);
    const refreshTimer = setInterval(() => this.refreshSchedule(), 60_000);
    this.destroyRef.onDestroy(() => {
      clearInterval(clockTimer);
      clearInterval(refreshTimer);
    });
  }

  protected formatDepartureTime(value: string): string {
    return this.formatTime(new Date(value));
  }

  protected formatRelativeTime(value: string): string {
    const minutes = Math.ceil((Date.parse(value) - this.now().getTime()) / 60_000);
    return minutes <= 0 ? 'Indul most' : `kb. ${minutes} perc múlva`;
  }

  protected modeLabel(mode: TransportMode): string {
    switch (mode) {
      case 'Bus':
        return 'BUSZ';
      case 'Trolley':
        return 'TROLIBUSZ';
      case 'Tram':
        return 'VILLAMOS';
    }
  }

  private refreshSchedule(): void {
    if (this.refreshing) {
      return;
    }
    this.refreshing = true;

    this.http
      .get<unknown>(`data/szkt-departures.json?cache=${Date.now()}`)
      .subscribe({
        next: (data) => {
          try {
            this.snapshot.set(parseSnapshot(data));
            this.loadError.set(null);
          } catch (error) {
            this.reportLoadError(error);
          } finally {
            this.isLoading.set(false);
            this.refreshing = false;
          }
        },
        error: (error: unknown) => {
          this.reportLoadError(error);
          this.isLoading.set(false);
          this.refreshing = false;
        },
      });
  }

  private reportLoadError(error: unknown): void {
    console.error('Unable to load the SZKT departures snapshot.', error);
    this.loadError.set('A friss SZKT-indulási adatok most nem érhetők el.');
  }

  private formatTime(date: Date): string {
    return new Intl.DateTimeFormat('hu-HU', { hour: '2-digit', minute: '2-digit' }).format(date);
  }
}
