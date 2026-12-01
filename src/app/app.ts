import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

interface Departure {
  line: string;
  destination: string;
  via: string;
  minutesFromNow: number;
  platform: string;
  status: 'Hamarosan' | 'Menetrend szerint';
  color: 'green' | 'blue';
}

@Component({
  imports: [],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly destroyRef = inject(DestroyRef);
  protected readonly currentTime = computed(() => this.formatTime(this.now()));
  protected readonly departures = computed(() => this.sampleDepartures.map((departure) => ({
    ...departure,
    time: this.formatTime(new Date(this.now().getTime() + departure.minutesFromNow * 60_000)),
  })));
  private readonly now = signal(new Date());
  private readonly sampleDepartures: Departure[] = [
    { line: '20', destination: 'Szeged vasútállomás', via: 'Mars tér · Dugonics tér', minutesFromNow: 1, platform: '1. kocsiállás', status: 'Hamarosan', color: 'green' },
    { line: '21', destination: 'Szeged vasútállomás', via: 'Dugonics tér · Rókusi krt.', minutesFromNow: 8, platform: '2. kocsiállás', status: 'Menetrend szerint', color: 'blue' },
    { line: '32', destination: 'Újszeged, Füvészkert', via: 'Dugonics tér · Klinikák', minutesFromNow: 15, platform: '1. kocsiállás', status: 'Menetrend szerint', color: 'green' },
    { line: '71', destination: 'Marostői városrész', via: 'Anna-kút · Szőregi út', minutesFromNow: 23, platform: '3. kocsiállás', status: 'Menetrend szerint', color: 'blue' },
    { line: '20', destination: 'Szeged vasútállomás', via: 'Mars tér · Dugonics tér', minutesFromNow: 31, platform: '1. kocsiállás', status: 'Menetrend szerint', color: 'green' },
    { line: '72', destination: 'Marostői városrész', via: 'Anna-kút · Szőregi út', minutesFromNow: 39, platform: '3. kocsiállás', status: 'Menetrend szerint', color: 'blue' },
    { line: '21', destination: 'Szeged vasútállomás', via: 'Dugonics tér · Rókusi krt.', minutesFromNow: 47, platform: '2. kocsiállás', status: 'Menetrend szerint', color: 'blue' },
    { line: '32', destination: 'Újszeged, Füvészkert', via: 'Dugonics tér · Klinikák', minutesFromNow: 55, platform: '1. kocsiállás', status: 'Menetrend szerint', color: 'green' },
    { line: '71', destination: 'Marostői városrész', via: 'Anna-kút · Szőregi út', minutesFromNow: 63, platform: '3. kocsiállás', status: 'Menetrend szerint', color: 'blue' },
    { line: '20', destination: 'Szeged vasútállomás', via: 'Mars tér · Dugonics tér', minutesFromNow: 71, platform: '1. kocsiállás', status: 'Menetrend szerint', color: 'green' },
  ];

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 60_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  private formatTime(date: Date): string {
    return new Intl.DateTimeFormat('hu-HU', { hour: '2-digit', minute: '2-digit' }).format(date);
  }
}
