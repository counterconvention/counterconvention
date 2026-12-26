import { Product, StoreSettings, SiteNotification, Order } from '../types';

export const initialStoreSettings: StoreSettings = {
  storeName: 'Counter',
  tagline: 'Loja e catálogo versátil multissegmento',
  // Integrações Modulares (começam desativadas até configuração no painel admin)
  whatsappEnabled: false,
  whatsappNumber: '',
  whatsappDisplay: '',
  instagramEnabled: false,
  instagramUser: '',
  instagramUrl: '',
  instagramFollowers: '',
  instagramPostsCount: 0,
  instagramBio: '',
  instagramPosts: [],
  discordEnabled: false,
  discordUrl: '',
  discordServerName: '',
  discordDisplay: 'Discord Oficial',
  discordWebhookUrl: '',
  // Contato e Localização (exibidos apenas após configurados no painel admin)
  email: '',
  landline: '',
  address: '',
  cityState: '',
  googleMapsUrl: '',
  openingHours: '',
  pixKey: '',
  freeShippingMinimum: 0,
  bannerEnabled: false,
  bannerText: '',
  lowStockThreshold: 3,
  adminPin: '9000',
  categories: [
    'Geral',
    'Eletrônicos & Tech',
    'Acessórios',
    'Casa & Estilo',
    'Vestuário',
    'Destaques'
  ],
  currencySymbol: 'R$',
  nicheDescription: 'Loja e catálogo versátil multissegmento',
  catalogSubtitle:
    'Explore produtos físicos e digitais disponíveis, confira detalhes em tempo real e monte seu pedido com praticidade.'
};

export const initialProducts: Product[] = [];

export const initialNotifications: SiteNotification[] = [];

export const initialOrders: Order[] = [];
