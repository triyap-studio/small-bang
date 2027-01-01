export class TokenBucket {
  #rate: number;
  #burst: number;
  #now: () => number;
  #tokens: number;
  #last: number;

  constructor(ratePerSec: number, burst: number, now: () => number) {
    this.#rate = ratePerSec;
    this.#burst = burst;
    this.#now = now;
    this.#tokens = burst;
    this.#last = now();
  }

  take(): boolean {
    const now = this.#now();
    const elapsed = Math.max(0, now - this.#last);
    this.#tokens = Math.min(this.#burst, this.#tokens + (elapsed / 1000) * this.#rate);
    this.#last = now;
    if (this.#tokens < 1) return false;
    this.#tokens -= 1;
    return true;
  }
}

/** One bucket per key, such as a client address. */
export function bucketsBy(ratePerSec: number, burst: number, now: () => number): (key: string) => boolean {
  const buckets = new Map<string, TokenBucket>();
  return (key) => {
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= 10_000) buckets.clear();
      buckets.set(key, (bucket = new TokenBucket(ratePerSec, burst, now)));
    }
    return bucket.take();
  };
}
