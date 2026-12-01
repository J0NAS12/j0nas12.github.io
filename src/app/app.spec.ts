import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
    TestBed.inject(HttpTestingController).expectOne((request) =>
      request.url.startsWith('data/szkt-departures.json?cache='),
    ).flush(snapshot);
  });

  it('should render the stop and ten upcoming SZKT departures', () => {
    const fixture = TestBed.createComponent(App);
    TestBed.inject(HttpTestingController).expectOne((request) =>
      request.url.startsWith('data/szkt-departures.json?cache='),
    ).flush(snapshot);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h2')?.textContent).toContain('Következő indulások');
    expect(compiled.querySelectorAll('.departure-row')).toHaveLength(10);
    expect(compiled.textContent).toContain('SZKT ADATOK');
    expect(compiled.textContent).toContain('TROLIBUSZ');
    expect(compiled.textContent).toContain('BUSZ');
    expect(compiled.textContent).toContain('Széchenyi tér (Kelemen utca)');
  });

  it('should show a visible error when the snapshot cannot be loaded', () => {
    const fixture = TestBed.createComponent(App);
    TestBed.inject(HttpTestingController)
      .expectOne((request) => request.url.startsWith('data/szkt-departures.json?cache='))
      .error(new ProgressEvent('network error'));
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'A friss SZKT-indulási adatok most nem érhetők el.',
    );
  });
});

const snapshot = {
  stop: 'Széchenyi tér',
  source: 'http://mobil.szkt.hu',
  fetchedAt: new Date().toISOString(),
  refreshIntervalMinutes: 5,
  departures: Array.from({ length: 10 }, (_, index) => ({
    line: String(index + 1),
    mode: index === 0 ? 'Trolley' : index === 1 ? 'Bus' : 'Tram',
    destination: `Célállomás ${index + 1}`,
    stop: index === 1 ? 'Széchenyi tér (Kelemen utca)' : 'Széchenyi tér',
    departureAt: new Date(Date.now() + (index + 1) * 60_000).toISOString(),
    isRealtime: index === 0,
    status: index === 0 ? 'Valós idejű becslés' : 'Menetrend szerint',
  })),
};
