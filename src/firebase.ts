import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  Order,
  Product,
  SiteNotification,
  StoreSettings
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'setemeiadoisotan@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission error on test/connection still confirms live connectivity to Firestore
    return true;
  }
}

export function isBootstrappedAdminUser(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(
    email &&
      email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
      emailVerified === true
  );
}

// --- Payload Sanitizers (strictly aligned with firebase-blueprint.json & firestore.rules) ---

const clip = (value: unknown, maxLen: number): string => {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
};

const safeNum = (value: unknown, min: number, max: number, fallback = 0): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function buildPublicSettingsPayload(settings: StoreSettings): Record<string, unknown> {
  const posts = Array.isArray(settings.instagramPosts)
    ? settings.instagramPosts.slice(0, 20).map((post) => ({
        id: clip(post.id, 128),
        imageUrl: typeof post.imageUrl === 'string' ? post.imageUrl.trim() : '',
        caption: clip(post.caption, 400),
        ...(post.productId ? { productId: clip(post.productId, 128) } : {})
      }))
    : [];

  const categories = Array.isArray(settings.categories)
    ? settings.categories
        .map((c) => clip(c, 80))
        .filter(Boolean)
        .slice(0, 50)
    : [];

  return {
    storeName: clip(settings.storeName, 100) || 'Counter',
    tagline: clip(settings.tagline, 200),
    nicheDescription: clip(settings.nicheDescription, 160),
    catalogSubtitle: clip(settings.catalogSubtitle, 400),
    currencySymbol: clip(settings.currencySymbol, 10) || 'R$',
    bannerEnabled: Boolean(settings.bannerEnabled),
    bannerText: clip(settings.bannerText, 220),
    whatsappEnabled: Boolean(settings.whatsappEnabled),
    whatsappNumber: clip(settings.whatsappNumber, 30),
    whatsappDisplay: clip(settings.whatsappDisplay, 40),
    instagramEnabled: Boolean(settings.instagramEnabled),
    instagramUser: clip(settings.instagramUser, 80),
    instagramUrl: clip(settings.instagramUrl, 300),
    instagramBio: clip(settings.instagramBio, 400),
    instagramFollowers: clip(settings.instagramFollowers, 40),
    instagramPostsCount: safeNum(settings.instagramPostsCount, 0, 1000000, 0),
    instagramPosts: posts,
    discordEnabled: Boolean(settings.discordEnabled),
    discordUrl: clip(settings.discordUrl, 300),
    discordServerName: clip(settings.discordServerName, 100),
    discordDisplay: clip(settings.discordDisplay, 100),
    email: clip(settings.email, 160),
    landline: clip(settings.landline, 40),
    address: clip(settings.address, 240),
    cityState: clip(settings.cityState, 120),
    openingHours: clip(settings.openingHours, 160),
    googleMapsUrl: clip(settings.googleMapsUrl, 400),
    freeShippingMinimum: safeNum(settings.freeShippingMinimum, 0, 1000000, 0),
    pixKey: clip(settings.pixKey, 160),
    lowStockThreshold: safeNum(settings.lowStockThreshold, 0, 10000, 3),
    categories,
    updatedAt: serverTimestamp()
  };
}

export function buildPrivateAdminPayload(settings: StoreSettings): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    adminPin: clip(settings.adminPin, 32) || '9000',
    discordWebhookUrl: clip(settings.discordWebhookUrl, 400),
    backupWebhookUrl: clip(settings.backupWebhookUrl, 400),
    backupWebhookToken: clip(settings.backupWebhookToken, 200),
    updatedAt: serverTimestamp()
  };

  if (
    settings.backupAutoFrequency === 'manual' ||
    settings.backupAutoFrequency === 'daily' ||
    settings.backupAutoFrequency === 'weekly'
  ) {
    payload.backupAutoFrequency = settings.backupAutoFrequency;
  }

  return payload;
}

export function buildProductPayload(product: Product): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: clip(product.id, 128),
    name: clip(product.name, 160) || 'Produto',
    category: clip(product.category, 80) || 'Geral',
    salePrice: safeNum(product.salePrice, 0, 1000000, 0),
    costPrice: safeNum(product.costPrice, 0, 1000000, 0),
    isPromo: Boolean(product.isPromo),
    isFeatured: Boolean(product.isFeatured),
    fabric: clip(product.fabric, 160),
    colors: (Array.isArray(product.colors) ? product.colors : [])
      .map((c) => clip(c, 60))
      .filter(Boolean)
      .slice(0, 20),
    sizes: (Array.isArray(product.sizes) ? product.sizes : [])
      .slice(0, 20)
      .map((s) => ({
        size: clip(s.size, 30) || 'Único',
        quantity: Math.floor(safeNum(s.quantity, 0, 100000, 0))
      })),
    images: (Array.isArray(product.images) ? product.images : [])
      .map((img) => (typeof img === 'string' ? img.trim() : ''))
      .filter(Boolean)
      .slice(0, 10),
    description: clip(product.description, 2000),
    createdAt: clip(product.createdAt, 64) || new Date().toISOString(),
    updatedAt: serverTimestamp()
  };

  if (product.isPromo && typeof product.promoPrice === 'number' && Number.isFinite(product.promoPrice)) {
    payload.promoPrice = safeNum(product.promoPrice, 0, 1000000, 0);
  }
  if (product.sku) {
    payload.sku = clip(product.sku, 80);
  }
  if (
    product.sizeSystem === 'letter' ||
    product.sizeSystem === 'numeric' ||
    product.sizeSystem === 'generic'
  ) {
    payload.sizeSystem = product.sizeSystem;
  }

  return payload;
}

export function buildOrderCreatePayload(order: Order): Record<string, unknown> {
  const customer: Record<string, unknown> = {
    name: clip(order.customer.name, 120) || 'Cliente',
    phone: clip(order.customer.phone, 30) || '0000000000',
    deliveryMethod: order.customer.deliveryMethod,
    paymentMethod: order.customer.paymentMethod
  };

  if (order.customer.address && order.customer.address.trim()) {
    customer.address = clip(order.customer.address, 300);
  }
  if (order.customer.notes && order.customer.notes.trim()) {
    customer.notes = clip(order.customer.notes, 500);
  }

  const payload: Record<string, unknown> = {
    id: clip(order.id, 128),
    items: (Array.isArray(order.items) ? order.items : []).slice(0, 50).map((it) => ({
      productId: clip(it.productId, 128),
      productName: clip(it.productName, 160),
      category: clip(it.category, 80),
      size: clip(it.size, 30),
      color: clip(it.color, 60),
      quantity: Math.floor(safeNum(it.quantity, 1, 10000, 1)),
      salePrice: safeNum(it.salePrice, 0, 1000000, 0),
      costPrice: safeNum(it.costPrice, 0, 1000000, 0)
    })),
    subtotal: safeNum(order.subtotal, 0, 10000000, 0),
    discount: safeNum(order.discount, 0, 10000000, 0),
    total: safeNum(order.total, 0, 10000000, 0),
    totalCost: safeNum(order.totalCost, 0, 10000000, 0),
    totalProfit: safeNum(order.totalProfit, -10000000, 10000000, 0),
    customer,
    status: 'Pendente',
    whatsappMessage: clip(order.whatsappMessage, 6000),
    createdAt: serverTimestamp()
  };

  if (order.clientMetadata) {
    payload.clientMetadata = JSON.parse(JSON.stringify(order.clientMetadata));
  }

  return payload;
}

export function buildNotificationPayload(notif: SiteNotification): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: clip(notif.id, 128),
    title: clip(notif.title, 160) || 'Aviso',
    message: clip(notif.message, 600) || '',
    type:
      notif.type === 'promo' ||
      notif.type === 'order' ||
      notif.type === 'alert' ||
      notif.type === 'info'
        ? notif.type
        : 'info',
    isRead: Boolean(notif.isRead),
    createdAt: serverTimestamp()
  };
  if (notif.link) {
    payload.link = clip(notif.link, 300);
  }
  return payload;
}

/**
 * Compresses an uploaded image File to a lightweight JPEG/WebP data URL
 * so merchant photos fit safely inside Firestore's 1MB document limit.
 */
export function compressImageFileToDataUrl(
  file: File,
  maxDimension = 900,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) {
        reject(new Error('Imagem vazia.'));
        return;
      }
      // Small SVGs or already tiny files (< 120 KB) can be stored as-is
      if (file.type === 'image/svg+xml' || raw.length < 120_000) {
        resolve(raw);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(raw);
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}
