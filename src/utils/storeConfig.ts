import { InstagramPost, StoreSettings } from '../types';

export const COUNTER_LOGO_URL =
  '/assets/aistudio/Gemini_Generated_Image_699b5216edabb8ba_08070ad1.jpeg';

const PLACEHOLDER_EXACT_VALUES = new Set([
  'replace',
  'replace store',
  'replace your tagline here',
  'replace here bio',
  'replace community',
  'replace@email.com',
  'replace-pix-key',
  'https://instagram.com/replace',
  'http://instagram.com/replace',
  'https://instagram.com/replace.profile',
  'https://discord.gg/replace',
  'http://discord.gg/replace',
  'https://maps.google.com/?q=0,0',
  'http://maps.google.com/?q=0,0',
  'rua exemplo, 000 - bairro',
  'cidade - uf, cep 00000-000',
  'replace address, 000 - center',
  'replace city - st, cep 00000-000',
  'segunda a sexta: 00:00 às 00:00',
  'segunda a sexta: 00:00 as 00:00',
  '(00) 0000-0000',
  '(00) 00000-0000',
  '00000000000',
  '0000000000',
  '5500000000000',
  '550000000000'
]);

/**
 * Returns true if a string is empty or matches one of the legacy template placeholders.
 */
export function isPlaceholderValue(value?: string | null): boolean {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return true;
  if (PLACEHOLDER_EXACT_VALUES.has(normalized)) return true;

  // Catch all-zero phone numbers or placeholder URLs
  const digitsOnly = normalized.replace(/\D/g, '');
  if (digitsOnly.length >= 8 && /^0+$/.test(digitsOnly)) return true;
  if (/^550{8,}$/.test(digitsOnly)) return true;

  return false;
}

export function cleanTextField(value?: string | null): string {
  if (isPlaceholderValue(value)) return '';
  return (value || '').trim();
}

export function normalizeUrl(raw?: string | null): string {
  const cleaned = cleanTextField(raw);
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://${cleaned}`;
}

export function cleanPhoneDigits(phone?: string | null): string {
  if (isPlaceholderValue(phone)) return '';
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 10 || /^0+$/.test(digits) || /^550{8,}$/.test(digits)) {
    return '';
  }
  return digits;
}

export function isWhatsAppConfigured(settings: Partial<StoreSettings>): boolean {
  if (!settings.whatsappEnabled) return false;
  return cleanPhoneDigits(settings.whatsappNumber).length >= 10;
}

export function getWhatsAppUrl(settings: Partial<StoreSettings>, message: string): string | null {
  if (!isWhatsAppConfigured(settings)) return null;
  let digits = cleanPhoneDigits(settings.whatsappNumber);
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getWhatsAppDisplay(settings: Partial<StoreSettings>): string {
  const display = cleanTextField(settings.whatsappDisplay);
  if (display) return display;
  const digits = cleanPhoneDigits(settings.whatsappNumber);
  if (!digits) return '';
  return formatBrazilianPhone(digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits);
}

export function getInstagramHandle(settings: Partial<StoreSettings>): string {
  const user = cleanTextField(settings.instagramUser).replace(/^@+/, '');
  if (user) return user;
  const url = cleanTextField(settings.instagramUrl);
  const match = url.match(/instagram\.com\/([^/?#]+)/i);
  if (match && match[1] && !isPlaceholderValue(match[1])) {
    return match[1].replace(/^@+/, '');
  }
  return '';
}

export function getInstagramUrl(settings: Partial<StoreSettings>): string | null {
  if (!settings.instagramEnabled) return null;
  const rawUrl = cleanTextField(settings.instagramUrl);
  if (rawUrl) return normalizeUrl(rawUrl);
  const handle = getInstagramHandle(settings);
  if (handle) return `https://instagram.com/${handle}`;
  return null;
}

export function isInstagramConfigured(settings: Partial<StoreSettings>): boolean {
  if (!settings.instagramEnabled) return false;
  return Boolean(getInstagramHandle(settings) || cleanTextField(settings.instagramUrl));
}

export function getConfiguredInstagramPosts(settings: Partial<StoreSettings>): InstagramPost[] {
  if (!isInstagramConfigured(settings)) return [];
  const posts = Array.isArray(settings.instagramPosts) ? settings.instagramPosts : [];
  return posts.filter((post) => Boolean(post && post.imageUrl && post.imageUrl.trim().length > 0));
}

export function isInstagramGalleryConfigured(settings: Partial<StoreSettings>): boolean {
  return getConfiguredInstagramPosts(settings).length > 0;
}

export function isDiscordConfigured(settings: Partial<StoreSettings>): boolean {
  if (!settings.discordEnabled) return false;
  return Boolean(cleanTextField(settings.discordUrl));
}

export function getDiscordUrl(settings: Partial<StoreSettings>): string | null {
  if (!isDiscordConfigured(settings)) return null;
  return normalizeUrl(settings.discordUrl);
}

export function isEmailConfigured(settings: Partial<StoreSettings>): boolean {
  const email = cleanTextField(settings.email);
  return Boolean(email && email.includes('@') && email.includes('.'));
}

export function isLandlineConfigured(settings: Partial<StoreSettings>): boolean {
  const raw = cleanTextField(settings.landline);
  if (!raw) return false;
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 && !/^0+$/.test(digits);
}

export function isGoogleMapsConfigured(settings: Partial<StoreSettings>): boolean {
  return Boolean(cleanTextField(settings.googleMapsUrl));
}

export function isAddressConfigured(settings: Partial<StoreSettings>): boolean {
  return Boolean(
    cleanTextField(settings.address) ||
      cleanTextField(settings.cityState) ||
      cleanTextField(settings.openingHours) ||
      isGoogleMapsConfigured(settings)
  );
}

export function isPhysicalPickupConfigured(settings: Partial<StoreSettings>): boolean {
  return Boolean(cleanTextField(settings.address) || cleanTextField(settings.cityState));
}

export function isPixKeyConfigured(settings: Partial<StoreSettings>): boolean {
  return Boolean(cleanTextField(settings.pixKey));
}

export function isLegacyDefaultBannerText(value?: string | null): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.includes('frete grátis nas compras acima de r$ 500') &&
    normalized.includes('5% off no pix')
  );
}

export function isBannerConfigured(settings: Partial<StoreSettings>): boolean {
  if (!settings.bannerEnabled) return false;
  const text = cleanTextField(settings.bannerText);
  if (!text) return false;
  return true;
}

export interface ContactChannelItem {
  id: 'whatsapp' | 'instagram' | 'discord' | 'email' | 'landline';
  label: string;
  sublabel: string;
  href: string;
  external: boolean;
}

export function getConfiguredDigitalChannels(settings: Partial<StoreSettings>): ContactChannelItem[] {
  const channels: ContactChannelItem[] = [];
  const storeName = cleanTextField(settings.storeName) || 'Counter';

  const waHref = getWhatsAppUrl(
    settings,
    `Olá! Estou visitando a ${storeName} e gostaria de falar com o atendimento.`
  );
  if (waHref) {
    channels.push({
      id: 'whatsapp',
      label: 'WhatsApp',
      sublabel: getWhatsAppDisplay(settings) || 'Atendimento direto',
      href: waHref,
      external: true
    });
  }

  const instaHref = getInstagramUrl(settings);
  if (instaHref) {
    const handle = getInstagramHandle(settings);
    channels.push({
      id: 'instagram',
      label: 'Instagram',
      sublabel: handle ? `@${handle}` : 'Perfil oficial',
      href: instaHref,
      external: true
    });
  }

  const discordHref = getDiscordUrl(settings);
  if (discordHref) {
    channels.push({
      id: 'discord',
      label: 'Discord',
      sublabel: cleanTextField(settings.discordServerName) || 'Comunidade oficial',
      href: discordHref,
      external: true
    });
  }

  return channels;
}

export function getConfiguredDirectContacts(settings: Partial<StoreSettings>): ContactChannelItem[] {
  const contacts: ContactChannelItem[] = [];

  if (isEmailConfigured(settings)) {
    const email = cleanTextField(settings.email);
    contacts.push({
      id: 'email',
      label: 'E-mail',
      sublabel: email,
      href: `mailto:${email}`,
      external: false
    });
  }

  if (isLandlineConfigured(settings)) {
    const landline = cleanTextField(settings.landline);
    const digits = landline.replace(/\D/g, '');
    contacts.push({
      id: 'landline',
      label: 'Telefone',
      sublabel: landline,
      href: `tel:${digits}`,
      external: false
    });
  }

  return contacts;
}

/**
 * Channels available for the floating "Fale Conosco" button.
 * Combines configured digital channels + direct contacts in priority order.
 */
export function getConfiguredFloatingChannels(settings: Partial<StoreSettings>): ContactChannelItem[] {
  return [
    ...getConfiguredDigitalChannels(settings),
    ...getConfiguredDirectContacts(settings)
  ];
}

export interface FooterLayoutSummary {
  digitalChannels: ContactChannelItem[];
  directContacts: ContactChannelItem[];
  hasDigitalChannels: boolean;
  hasDirectContacts: boolean;
  hasLocation: boolean;
  configuredSectionCount: number; // 0 to 3 (excluding brand column)
  totalColumns: number; // 1 to 4 (including brand column)
}

export function getFooterLayoutSummary(settings: Partial<StoreSettings>): FooterLayoutSummary {
  const digitalChannels = getConfiguredDigitalChannels(settings);
  const directContacts = getConfiguredDirectContacts(settings);
  const hasDigitalChannels = digitalChannels.length > 0;
  const hasDirectContacts = directContacts.length > 0;
  const hasLocation = isAddressConfigured(settings);

  const configuredSectionCount =
    (hasDigitalChannels ? 1 : 0) +
    (hasDirectContacts ? 1 : 0) +
    (hasLocation ? 1 : 0);

  return {
    digitalChannels,
    directContacts,
    hasDigitalChannels,
    hasDirectContacts,
    hasLocation,
    configuredSectionCount,
    totalColumns: 1 + configuredSectionCount
  };
}

/**
 * Formats a Brazilian phone input progressively: (11) 99999-9999 or (11) 9999-9999
 */
export function formatBrazilianPhone(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Clamps a cart item quantity against live available stock.
 */
export function clampCartQuantity(desired: number, availableStock: number): number {
  const safeStock = Math.max(0, Math.floor(availableStock));
  if (safeStock === 0) return 0;
  const safeDesired = Math.max(1, Math.floor(desired));
  return Math.min(safeDesired, safeStock);
}

/**
 * Sanitizes settings loaded from localStorage so legacy template placeholders
 * (such as "Replace Store", "replace@email.com", "(00) 0000-0000") are cleaned
 * while preserving any real merchant configuration.
 */
export function sanitizeStoredSettings(
  raw: Partial<StoreSettings> | null | undefined,
  defaults: StoreSettings
): StoreSettings {
  const merged: StoreSettings = { ...defaults, ...(raw || {}) };

  // Migrate legacy "Replace Store" brand name to "Counter"
  if (!merged.storeName || isPlaceholderValue(merged.storeName)) {
    merged.storeName = 'Counter';
  }

  if (
    isPlaceholderValue(merged.tagline) ||
    merged.tagline.trim().toLowerCase() === 'catálogo oficial'
  ) {
    merged.tagline = defaults.tagline;
  }

  if (
    !merged.nicheDescription ||
    isPlaceholderValue(merged.nicheDescription) ||
    merged.nicheDescription.trim().toLowerCase() === 'loja oficial' ||
    merged.nicheDescription.trim().toLowerCase() === 'catálogo oficial'
  ) {
    merged.nicheDescription = defaults.nicheDescription;
  }

  const normalizedSubtitle = (merged.catalogSubtitle || '').trim().toLowerCase();
  if (
    !normalizedSubtitle ||
    isPlaceholderValue(merged.catalogSubtitle) ||
    normalizedSubtitle.includes('selecione suas peças favoritas')
  ) {
    merged.catalogSubtitle = defaults.catalogSubtitle;
  }

  // Clear legacy pre-filled announcement banner so it only appears after admin configures it
  if (isLegacyDefaultBannerText(merged.bannerText)) {
    merged.bannerText = '';
    merged.bannerEnabled = false;
  }

  if (isPlaceholderValue(merged.whatsappNumber)) {
    merged.whatsappNumber = '';
    merged.whatsappEnabled = false;
  }
  if (isPlaceholderValue(merged.whatsappDisplay)) {
    merged.whatsappDisplay = '';
  }

  if (isPlaceholderValue(merged.instagramUser)) {
    merged.instagramUser = '';
  }
  if (isPlaceholderValue(merged.instagramUrl)) {
    merged.instagramUrl = '';
  }
  if (isPlaceholderValue(merged.instagramBio)) {
    merged.instagramBio = '';
  }
  if (merged.instagramFollowers === '0k') {
    merged.instagramFollowers = '';
  }
  if (!merged.instagramUser && !merged.instagramUrl) {
    merged.instagramEnabled = false;
  }
  if (!Array.isArray(merged.instagramPosts)) {
    merged.instagramPosts = [];
  }

  if (isPlaceholderValue(merged.discordUrl)) {
    merged.discordUrl = '';
    merged.discordEnabled = false;
  }
  if (isPlaceholderValue(merged.discordServerName)) {
    merged.discordServerName = '';
  }

  if (isPlaceholderValue(merged.email)) merged.email = '';
  if (isPlaceholderValue(merged.landline)) merged.landline = '';
  if (isPlaceholderValue(merged.address)) merged.address = '';
  if (isPlaceholderValue(merged.cityState)) merged.cityState = '';
  if (isPlaceholderValue(merged.googleMapsUrl)) merged.googleMapsUrl = '';
  if (isPlaceholderValue(merged.openingHours)) merged.openingHours = '';
  if (isPlaceholderValue(merged.pixKey)) merged.pixKey = '';

  return merged;
}
