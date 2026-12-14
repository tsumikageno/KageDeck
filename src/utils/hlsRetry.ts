export type HlsRetryType = 'network' | 'media';

export class HlsRetryController {
  private networkRetries = 0;
  private mediaRetries = 0;

  constructor(
    private readonly maxNetworkRetries = 3,
    private readonly maxMediaRetries = 2,
    private readonly baseDelayMs = 1000
  ) {}

  nextDelay(type: HlsRetryType): number | null {
    if (type === 'network') {
      if (this.networkRetries >= this.maxNetworkRetries) return null;
      const delay = this.baseDelayMs * 2 ** this.networkRetries;
      this.networkRetries += 1;
      return delay;
    }

    if (this.mediaRetries >= this.maxMediaRetries) return null;
    const delay = this.baseDelayMs * 2 ** this.mediaRetries;
    this.mediaRetries += 1;
    return delay;
  }

  reset(): void {
    this.networkRetries = 0;
    this.mediaRetries = 0;
  }
}
