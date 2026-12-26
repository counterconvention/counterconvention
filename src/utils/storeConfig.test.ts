import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPlaceholderValue,
  isWhatsAppConfigured,
  isInstagramConfigured,
  isInstagramGalleryConfigured,
  isDiscordConfigured,
  isEmailConfigured,
  isLandlineConfigured,
  isAddressConfigured,
  isBannerConfigured,
  isLegacyDefaultBannerText,
  getConfiguredFloatingChannels,
  getFooterLayoutSummary,
  getWhatsAppUrl,
  formatBrazilianPhone,
  clampCartQuantity,
  sanitizeStoredSettings
} from './storeConfig';
import { initialStoreSettings } from '../data/initialData';

test('isPlaceholderValue detects legacy placeholders and accepts real data', () => {
  assert.equal(isPlaceholderValue('Replace Store'), true);
  assert.equal(isPlaceholderValue('replace@email.com'), true);
  assert.equal(isPlaceholderValue('(00) 0000-0000'), true);
  assert.equal(isPlaceholderValue('00000000000'), true);
  assert.equal(isPlaceholderValue('Rua Exemplo, 000 - Bairro'), true);
  assert.equal(isPlaceholderValue('https://maps.google.com/?q=0,0'), true);
  assert.equal(isPlaceholderValue('https://instagram.com/replace'), true);
  assert.equal(isPlaceholderValue(''), true);

  assert.equal(isPlaceholderValue('Counter'), false);
  assert.equal(isPlaceholderValue('contato@counter.com.br'), false);
  assert.equal(isPlaceholderValue('(11) 99888-7766'), false);
  assert.equal(isPlaceholderValue('Av. Paulista, 1000 - Bela Vista'), false);
});

test('fresh initialStoreSettings starts clean as Counter with zero unconfigured channels', () => {
  assert.equal(initialStoreSettings.storeName, 'Counter');
  assert.equal(isWhatsAppConfigured(initialStoreSettings), false);
  assert.equal(isInstagramConfigured(initialStoreSettings), false);
  assert.equal(isInstagramGalleryConfigured(initialStoreSettings), false);
  assert.equal(isDiscordConfigured(initialStoreSettings), false);
  assert.equal(isEmailConfigured(initialStoreSettings), false);
  assert.equal(isLandlineConfigured(initialStoreSettings), false);
  assert.equal(isAddressConfigured(initialStoreSettings), false);
  assert.equal(isBannerConfigured(initialStoreSettings), false);
  assert.equal(getConfiguredFloatingChannels(initialStoreSettings).length, 0);

  const footer = getFooterLayoutSummary(initialStoreSettings);
  assert.equal(footer.configuredSectionCount, 0);
  assert.equal(footer.totalColumns, 1);
  assert.equal(footer.hasDigitalChannels, false);
  assert.equal(footer.hasDirectContacts, false);
  assert.equal(footer.hasLocation, false);
});

test('channels, Instagram gallery, floating contact, and footer adapt dynamically when configured', () => {
  const configured = {
    ...initialStoreSettings,
    whatsappEnabled: true,
    whatsappNumber: '11998887766',
    whatsappDisplay: '(11) 99888-7766',
    instagramEnabled: true,
    instagramUser: 'counter.oficial',
    instagramUrl: 'https://instagram.com/counter.oficial',
    instagramPosts: [
      {
        id: 'ig-1',
        imageUrl: 'https://example.com/photo1.jpg',
        caption: 'Nova coleção Counter'
      }
    ],
    email: 'contato@counter.com.br',
    address: 'Av. Paulista, 1000',
    cityState: 'São Paulo - SP'
  };

  assert.equal(isWhatsAppConfigured(configured), true);
  assert.ok(getWhatsAppUrl(configured, 'Oi')?.startsWith('https://wa.me/5511998887766?text='));
  assert.equal(isInstagramConfigured(configured), true);
  assert.equal(isInstagramGalleryConfigured(configured), true);
  assert.equal(isDiscordConfigured(configured), false);
  assert.equal(isEmailConfigured(configured), true);
  assert.equal(isLandlineConfigured(configured), false);
  assert.equal(isAddressConfigured(configured), true);

  // Floating channels include WhatsApp, Instagram, and Email (3 channels)
  const floating = getConfiguredFloatingChannels(configured);
  assert.deepEqual(
    floating.map((c) => c.id),
    ['whatsapp', 'instagram', 'email']
  );

  // Footer includes all 3 sections + Brand = 4 columns
  const footer = getFooterLayoutSummary(configured);
  assert.equal(footer.configuredSectionCount, 3);
  assert.equal(footer.totalColumns, 4);
});

test('Instagram profile configured without posts hides gallery cleanly', () => {
  const profileOnly = {
    ...initialStoreSettings,
    instagramEnabled: true,
    instagramUser: 'counter.loja',
    instagramPosts: []
  };

  assert.equal(isInstagramConfigured(profileOnly), true);
  assert.equal(isInstagramGalleryConfigured(profileOnly), false);
});

test('sanitizeStoredSettings migrates legacy Replace Store and clears placeholders while keeping real user config', () => {
  const legacy = {
    storeName: 'Replace Store',
    tagline: 'replace your tagline here',
    whatsappEnabled: true,
    whatsappNumber: '00000000000',
    whatsappDisplay: '(00) 0000-0000',
    instagramEnabled: true,
    instagramUser: 'replace',
    instagramUrl: 'https://instagram.com/replace',
    discordEnabled: true,
    discordUrl: 'https://discord.gg/replace',
    email: 'replace@email.com',
    landline: '(00) 0000-0000',
    address: 'Rua Exemplo, 000 - Bairro',
    cityState: 'Cidade - UF, CEP 00000-000',
    googleMapsUrl: 'https://maps.google.com/?q=0,0',
    openingHours: 'Segunda a Sexta: 00:00 às 00:00',
    pixKey: 'replace@email.com'
  };

  const sanitized = sanitizeStoredSettings(legacy, initialStoreSettings);
  assert.equal(sanitized.storeName, 'Counter');
  assert.equal(isWhatsAppConfigured(sanitized), false);
  assert.equal(isInstagramConfigured(sanitized), false);
  assert.equal(isDiscordConfigured(sanitized), false);
  assert.equal(isEmailConfigured(sanitized), false);
  assert.equal(isLandlineConfigured(sanitized), false);
  assert.equal(isAddressConfigured(sanitized), false);

  // Real user config must be preserved
  const realUser = sanitizeStoredSettings(
    {
      storeName: 'Counter',
      whatsappEnabled: true,
      whatsappNumber: '5511987654321',
      email: 'oi@counter.com.br'
    },
    initialStoreSettings
  );
  assert.equal(realUser.storeName, 'Counter');
  assert.equal(isWhatsAppConfigured(realUser), true);
  assert.equal(isEmailConfigured(realUser), true);
});

test('formatBrazilianPhone and clampCartQuantity behave deterministically', () => {
  assert.equal(formatBrazilianPhone('11987654321'), '(11) 98765-4321');
  assert.equal(formatBrazilianPhone('1133334444'), '(11) 3333-4444');
  assert.equal(formatBrazilianPhone('11'), '(11');

  assert.equal(clampCartQuantity(5, 3), 3);
  assert.equal(clampCartQuantity(0, 3), 1);
  assert.equal(clampCartQuantity(2, 0), 0);
  assert.equal(clampCartQuantity(2, 10), 2);
});

test('top announcement banner stays hidden until configured and legacy cached banner/subtitle are cleaned', () => {
  assert.equal(
    isLegacyDefaultBannerText('Frete Grátis nas compras acima de R$ 500 • 5% OFF no Pix'),
    true
  );

  const migrated = sanitizeStoredSettings(
    {
      storeName: 'Counter',
      tagline: 'Catálogo Oficial',
      bannerEnabled: true,
      bannerText: 'Frete Grátis nas compras acima de R$ 500 • 5% OFF no Pix',
      catalogSubtitle:
        'Selecione suas peças favoritas, confira disponibilidade de cores e tamanhos em tempo real e feche seu pedido com atendimento via WhatsApp.'
    },
    initialStoreSettings
  );

  assert.equal(isBannerConfigured(migrated), false);
  assert.equal(migrated.bannerText, '');
  assert.equal(migrated.tagline, 'Loja e catálogo versátil multissegmento');
  assert.ok(migrated.catalogSubtitle?.includes('físicos e digitais'));

  const adminConfigured = {
    ...migrated,
    bannerEnabled: true,
    bannerText: 'Novos lançamentos disponíveis hoje na Counter'
  };
  assert.equal(isBannerConfigured(adminConfigured), true);
});

