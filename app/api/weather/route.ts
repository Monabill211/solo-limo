import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=30.0444&longitude=31.2357&current=temperature_2m',
      { next: { revalidate: 900 }, signal: AbortSignal.timeout(5000) },
    );
    if (!response.ok) throw new Error('Weather provider unavailable');
    const { current } = await response.json();
    if (!Number.isFinite(current?.temperature_2m)) throw new Error('Invalid temperature');
    return NextResponse.json({ temp: Math.round(current.temperature_2m) });
  } catch {
    return NextResponse.json({ error: 'weather_unavailable' }, { status: 503 });
  }
}
