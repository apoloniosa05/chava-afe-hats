import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SHIPPO_CONFIG,
  computeCapParcel,
  fetchShippoRates,
  hasValidShippoOrigin,
  mapShippoTrackingStatusToOrderStatus,
  normalizeShippoConfig,
  purchaseShippoLabel,
} from '../../server/lib/shippo';

describe('Shippo shipping helpers and REST client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('computes cap parcel weight and dimensions accurately by quantity', () => {
    const single = computeCapParcel(1, DEFAULT_SHIPPO_CONFIG.default_parcel);
    expect(single).toEqual({
      length: '8',
      width: '8',
      height: '5',
      distance_unit: 'in',
      weight: '12',
      mass_unit: 'oz',
    });

    const fiveCaps = computeCapParcel(5, DEFAULT_SHIPPO_CONFIG.default_parcel);
    expect(fiveCaps.weight).toBe('44'); // 4 + 5 * 8
    expect(fiveCaps.height).toBe('9'); // 5 + 4
  });

  it('validates U.S. origin address completeness', () => {
    const empty = normalizeShippoConfig(null);
    expect(hasValidShippoOrigin(empty)).toBe(false);

    const valid = normalizeShippoConfig({
      origin_address: {
        name: 'AFE HATS',
        street1: '123 Main St',
        city: 'Los Angeles',
        state: 'ca',
        zip: '90001',
      },
    });
    expect(valid.origin_address.state).toBe('CA');
    expect(hasValidShippoOrigin(valid)).toBe(true);
  });

  it('maps Shippo tracking statuses to internal order statuses', () => {
    expect(mapShippoTrackingStatusToOrderStatus('PRE_TRANSIT')).toBeNull();
    expect(mapShippoTrackingStatusToOrderStatus('TRANSIT')).toBe('shipped');
    expect(mapShippoTrackingStatusToOrderStatus('DELIVERED')).toBe('delivered');
    expect(mapShippoTrackingStatusToOrderStatus('RETURNED')).toBe('returned');
  });

  it('fetches and sorts USD Shippo rates and purchases PDF labels', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/shipments')) {
        return new Response(
          JSON.stringify({
            object_id: 'ship_123',
            rates: [
              {
                object_id: 'rate_priority',
                provider: 'USPS',
                amount: '9.85',
                currency: 'USD',
                estimated_days: 2,
                servicelevel: { name: 'Priority Mail', token: 'usps_priority' },
              },
              {
                object_id: 'rate_ground',
                provider: 'USPS',
                amount: '5.40',
                currency: 'USD',
                estimated_days: 5,
                servicelevel: { name: 'Ground Advantage', token: 'usps_ground_advantage' },
              },
            ],
          }),
          { status: 201 }
        );
      }

      if (url.endsWith('/transactions')) {
        return new Response(
          JSON.stringify({
            object_id: 'tx_999',
            status: 'SUCCESS',
            tracking_number: '9400111899223344556677',
            tracking_url_provider: 'https://tools.usps.com/go/TrackConfirmAction?qtc_tLabels1=9400111899223344556677',
            label_url: 'https://shippo-delivery.s3.amazonaws.com/label-999.pdf',
            tracking_status: 'PRE_TRANSIT',
            rate: {
              object_id: 'rate_ground',
              amount: '5.40',
              provider: 'USPS',
              servicelevel: { name: 'Ground Advantage' },
            },
          }),
          { status: 201 }
        );
      }

      return new Response('{}', { status: 404 });
    });

    const config = normalizeShippoConfig({
      origin_address: {
        name: 'AFE HATS',
        street1: '123 Main St',
        city: 'Los Angeles',
        state: 'CA',
        zip: '90001',
      },
    });

    const ratesRes = await fetchShippoRates({
      config,
      destination: { state: 'TX', zip: '75001', city: 'Dallas', street1: '500 Elm St' },
      itemCount: 1,
      apiKey: 'shippo_test_mock_key',
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(ratesRes.rates).toHaveLength(2);
    expect(ratesRes.rates[0].rateId).toBe('rate_ground');
    expect(ratesRes.rates[0].amountCents).toBe(540);

    const label = await purchaseShippoLabel({
      rateId: 'rate_ground',
      labelFileType: 'PDF_4x6',
      apiKey: 'shippo_test_mock_key',
    });

    expect(label.transactionId).toBe('tx_999');
    expect(label.trackingNumber).toBe('9400111899223344556677');
    expect(label.labelUrl).toContain('label-999.pdf');
    expect(label.amountCents).toBe(540);
  });
});
