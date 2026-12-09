export type UsZoneType = 'contiguous_us' | 'alaska' | 'hawaii' | 'us_territories';

export interface UsStateOption {
  code: string;
  name: string;
  zone: UsZoneType;
}

export const US_STATES_AND_TERRITORIES: UsStateOption[] = [
  { code: 'AL', name: 'Alabama', zone: 'contiguous_us' },
  { code: 'AK', name: 'Alaska', zone: 'alaska' },
  { code: 'AZ', name: 'Arizona', zone: 'contiguous_us' },
  { code: 'AR', name: 'Arkansas', zone: 'contiguous_us' },
  { code: 'CA', name: 'California', zone: 'contiguous_us' },
  { code: 'CO', name: 'Colorado', zone: 'contiguous_us' },
  { code: 'CT', name: 'Connecticut', zone: 'contiguous_us' },
  { code: 'DE', name: 'Delaware', zone: 'contiguous_us' },
  { code: 'DC', name: 'District of Columbia', zone: 'contiguous_us' },
  { code: 'FL', name: 'Florida', zone: 'contiguous_us' },
  { code: 'GA', name: 'Georgia', zone: 'contiguous_us' },
  { code: 'HI', name: 'Hawaii', zone: 'hawaii' },
  { code: 'ID', name: 'Idaho', zone: 'contiguous_us' },
  { code: 'IL', name: 'Illinois', zone: 'contiguous_us' },
  { code: 'IN', name: 'Indiana', zone: 'contiguous_us' },
  { code: 'IA', name: 'Iowa', zone: 'contiguous_us' },
  { code: 'KS', name: 'Kansas', zone: 'contiguous_us' },
  { code: 'KY', name: 'Kentucky', zone: 'contiguous_us' },
  { code: 'LA', name: 'Louisiana', zone: 'contiguous_us' },
  { code: 'ME', name: 'Maine', zone: 'contiguous_us' },
  { code: 'MD', name: 'Maryland', zone: 'contiguous_us' },
  { code: 'MA', name: 'Massachusetts', zone: 'contiguous_us' },
  { code: 'MI', name: 'Michigan', zone: 'contiguous_us' },
  { code: 'MN', name: 'Minnesota', zone: 'contiguous_us' },
  { code: 'MS', name: 'Mississippi', zone: 'contiguous_us' },
  { code: 'MO', name: 'Missouri', zone: 'contiguous_us' },
  { code: 'MT', name: 'Montana', zone: 'contiguous_us' },
  { code: 'NE', name: 'Nebraska', zone: 'contiguous_us' },
  { code: 'NV', name: 'Nevada', zone: 'contiguous_us' },
  { code: 'NH', name: 'New Hampshire', zone: 'contiguous_us' },
  { code: 'NJ', name: 'New Jersey', zone: 'contiguous_us' },
  { code: 'NM', name: 'New Mexico', zone: 'contiguous_us' },
  { code: 'NY', name: 'New York', zone: 'contiguous_us' },
  { code: 'NC', name: 'North Carolina', zone: 'contiguous_us' },
  { code: 'ND', name: 'North Dakota', zone: 'contiguous_us' },
  { code: 'OH', name: 'Ohio', zone: 'contiguous_us' },
  { code: 'OK', name: 'Oklahoma', zone: 'contiguous_us' },
  { code: 'OR', name: 'Oregon', zone: 'contiguous_us' },
  { code: 'PA', name: 'Pennsylvania', zone: 'contiguous_us' },
  { code: 'RI', name: 'Rhode Island', zone: 'contiguous_us' },
  { code: 'SC', name: 'South Carolina', zone: 'contiguous_us' },
  { code: 'SD', name: 'South Dakota', zone: 'contiguous_us' },
  { code: 'TN', name: 'Tennessee', zone: 'contiguous_us' },
  { code: 'TX', name: 'Texas', zone: 'contiguous_us' },
  { code: 'UT', name: 'Utah', zone: 'contiguous_us' },
  { code: 'VT', name: 'Vermont', zone: 'contiguous_us' },
  { code: 'VA', name: 'Virginia', zone: 'contiguous_us' },
  { code: 'WA', name: 'Washington', zone: 'contiguous_us' },
  { code: 'WV', name: 'West Virginia', zone: 'contiguous_us' },
  { code: 'WI', name: 'Wisconsin', zone: 'contiguous_us' },
  { code: 'WY', name: 'Wyoming', zone: 'contiguous_us' },
  { code: 'PR', name: 'Puerto Rico', zone: 'us_territories' },
  { code: 'GU', name: 'Guam', zone: 'us_territories' },
  { code: 'VI', name: 'U.S. Virgin Islands', zone: 'us_territories' },
  { code: 'AS', name: 'American Samoa', zone: 'us_territories' },
  { code: 'MP', name: 'Northern Mariana Islands', zone: 'us_territories' },
];

const STATE_MAP = new Map(US_STATES_AND_TERRITORIES.map((s) => [s.code, s]));

export interface EnabledShippingZones {
  contiguous_us: boolean;
  alaska: boolean;
  hawaii: boolean;
  us_territories: boolean;
  disabled_states?: string[];
}

export const US_ZIP_REGEX = /^\d{5}(-\d{4})?$/;

export function isValidUsStateCode(stateCode: string): boolean {
  return STATE_MAP.has(stateCode.trim().toUpperCase());
}

export function getStateInfo(stateCode: string): UsStateOption | undefined {
  return STATE_MAP.get(stateCode.trim().toUpperCase());
}

export function getUsZoneForState(stateCode: string): UsZoneType | null {
  return STATE_MAP.get(stateCode.trim().toUpperCase())?.zone ?? null;
}

export function isValidUsZipCode(zipCode: string): boolean {
  return US_ZIP_REGEX.test(zipCode.trim());
}

export function isUsStateShippingEnabled(
  stateCode: string,
  enabledZones: EnabledShippingZones
): { enabled: boolean; zone: UsZoneType | null; reason?: string } {
  const normalized = stateCode.trim().toUpperCase();
  const info = STATE_MAP.get(normalized);
  if (!info) {
    return { enabled: false, zone: null, reason: 'Invalid U.S. state or territory code.' };
  }

  if (enabledZones.disabled_states?.map((s) => s.toUpperCase()).includes(normalized)) {
    return {
      enabled: false,
      zone: info.zone,
      reason: `Shipping to ${info.name} (${info.code}) is currently disabled by store settings.`,
    };
  }

  if (!enabledZones[info.zone]) {
    const labelMap: Record<UsZoneType, string> = {
      contiguous_us: 'Contiguous U.S.',
      alaska: 'Alaska',
      hawaii: 'Hawaii',
      us_territories: 'U.S. Territories',
    };
    return {
      enabled: false,
      zone: info.zone,
      reason: `Shipping to ${labelMap[info.zone]} (${info.name}) is currently not enabled.`,
    };
  }

  return { enabled: true, zone: info.zone };
}
