import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Product,
  CartItem,
  Order,
  OrderStatus,
  SiteNotification,
  StoreSettings,
  ProductCategory,
  ProductSize,
  OrderCustomer,
  CompleteStoreBackup,
  StoredBackupSnapshot,
  BackupAnalysisResult,
  DEFAULT_CATEGORIES
} from '../types';
import {
  initialProducts,
  initialStoreSettings,
  initialNotifications,
  initialOrders
} from '../data/initialData';
import { playOrderNotificationSound } from '../utils/audio';
import { getClientMetadata } from '../utils/clientMetadata';
import { computeSha256, encryptData, decryptData } from '../utils/backupCrypto';
import { sendDiscordOrderNotification } from '../utils/discordIntegration';
import {
  registerServiceWorker,
  sendBrowserOrderNotification,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  disablePushAlerts,
  NotificationPermissionStatus
} from '../utils/browserNotifications';
import {
  sanitizeStoredSettings,
  getWhatsAppUrl,
  isPhysicalPickupConfigured,
  cleanTextField,
  clampCartQuantity
} from '../utils/storeConfig';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  OperationType,
  handleFirestoreError,
  testConnection,
  isBootstrappedAdminUser,
  buildPublicSettingsPayload,
  buildPrivateAdminPayload,
  buildProductPayload,
  buildOrderCreatePayload,
  buildNotificationPayload,
  toIsoString
} from '../firebase';

interface StoreContextType {
  // Store Settings
  settings: StoreSettings;
  updateSettings: (newSettings: Partial<StoreSettings>) => void;

  // Catalog Products
  products: Product[];
  addProduct: (product: Omit<Product, 'id' | 'createdAt'>) => void;
  updateProduct: (id: string, product: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  bulkAdjustStock: (productId: string, size: ProductSize, delta: number) => void;
  setProductSizeStock: (productId: string, size: ProductSize, quantity: number) => void;
  setAllSizesStock: (productId: string, quantity: number) => void;
  bulkCategoryStockAdjustment: (category: ProductCategory, delta: number) => void;
  importProductsList: (newProducts: Product[], replace: boolean) => void;

  // Shopping Cart
  cart: CartItem[];
  addToCart: (product: Product, size: ProductSize, color: string, qty?: number) => boolean;
  removeFromCart: (productId: string, size: ProductSize, color: string) => void;
  updateCartQuantity: (productId: string, size: ProductSize, color: string, quantity: number) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  cartFeedback: { productName: string; qty: number } | null;
  dismissCartFeedback: () => void;

  // Orders & Real-time Alerts
  orders: Order[];
  createOrderFromCart: (customer: OrderCustomer) => { order: Order; waUrl: string };
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  deleteOrder: (orderId: string) => void;
  latestNewOrder: Order | null;
  dismissLatestOrder: () => void;
  unreadOrdersCount: number;

  // Notifications
  notifications: SiteNotification[];
  unreadNotificationsCount: number;
  addNotification: (notif: Omit<SiteNotification, 'id' | 'createdAt' | 'isRead'>) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteNotification: (id: string) => void;
  notificationPermission: NotificationPermissionStatus;
  requestBrowserPushPermission: () => Promise<boolean>;
  disableBrowserPushAlerts: () => void;
  triggerTestOrderNotification: (delaySeconds?: number) => Promise<void>;
  testNotificationCountdown: number | null;

  // Navigation & Modals
  currentView: 'catalog' | 'admin';
  setCurrentView: (view: 'catalog' | 'admin') => void;
  isAdminAuthenticated: boolean;
  isFirebaseAdmin: boolean;
  firebaseUser: User | null;
  cloudSyncReady: boolean;
  isAdminPinModalOpen: boolean;
  setIsAdminPinModalOpen: (open: boolean) => void;
  requestAdminAccess: () => void;
  loginAdmin: (pin: string) => boolean;
  loginAdminWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  syncLocalStateToCloud: () => Promise<{ success: boolean; message: string }>;
  logoutAdmin: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;
  selectedCategory: ProductCategory | 'Todos';
  setSelectedCategory: (cat: ProductCategory | 'Todos') => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Stock Alerts
  lowStockProducts: { product: Product; totalStock: number }[];
  outOfStockProducts: Product[];

  // Full System Backup & Migration
  getCompleteBackupData: (password?: string) => Promise<{ dataString: string; rawBackup: CompleteStoreBackup; checksum: string; isEncrypted: boolean }>;
  restoreCompleteBackup: (backupText: string, password?: string) => Promise<{ success: boolean; message: string; stats?: { settingsCount: number; notificationsCount: number; productsCount: number; ordersCount: number } }>;
  syncBackupToCloudApi: (url: string, token?: string, password?: string) => Promise<{ success: boolean; message: string; httpStatus?: number; timestamp?: string }>;
  importSettingsFromCsv: (newSettings: Partial<StoreSettings>) => void;
  importNotificationsFromCsv: (newNotifs: SiteNotification[], replace?: boolean) => void;

  // Snapshots por Horário e Google Drive
  snapshots: StoredBackupSnapshot[];
  createHourlySnapshot: (label?: string, type?: 'hourly' | 'daily' | 'manual') => Promise<StoredBackupSnapshot>;
  restoreSnapshotById: (snapshotId: string) => Promise<{ success: boolean; message: string; stats?: any }>;
  deleteSnapshotById: (snapshotId: string) => void;
  exportSnapshotAsJson: (snapshotIdOrData: string | CompleteStoreBackup) => void;
  exportGoogleDriveBackup: (password?: string) => Promise<{ dataString: string; filename: string }>;
  analyzeBackup: (backupText: string, password?: string) => Promise<BackupAnalysisResult>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const STORAGE_KEYS = {
  SETTINGS: 'counter_store_settings_v2',
  PRODUCTS: 'counter_store_products_v3',
  ORDERS: 'counter_store_orders_v2',
  NOTIFICATIONS: 'counter_store_notifications_v2',
  CART: 'counter_store_cart_v2',
  LAST_ORDER_EVENT: 'counter_last_order_event_v2',
  SNAPSHOTS: 'counter_backup_snapshots_v2',
  LAST_DAILY_BACKUP: 'counter_last_daily_backup_date'
};

export const PERSISTENCE_KEYS = {
  SETTINGS: [
    'counter_store_settings_v2',
    'counter_store_settings',
    'aurea_store_settings_v1',
    'aurea_store_settings'
  ],
  PRODUCTS: [
    'counter_store_products_v3',
    'counter_store_products_v2',
    'counter_store_products',
    'aurea_store_products_v2',
    'aurea_store_products'
  ],
  ORDERS: [
    'counter_store_orders_v2',
    'counter_store_orders',
    'aurea_store_orders_v1'
  ],
  NOTIFICATIONS: [
    'counter_store_notifications_v2',
    'counter_store_notifications',
    'aurea_store_notifications_v1'
  ],
  CART: ['counter_store_cart_v2', 'counter_store_cart'],
  SNAPSHOTS: ['counter_backup_snapshots_v2', 'counter_backup_snapshots'],
  LAST_ORDER_EVENT: 'counter_last_order_event_v2',
  LAST_DAILY_BACKUP: 'counter_last_daily_backup_date'
};

export const getStoredValue = (keys: string[]): string | null => {
  if (typeof localStorage === 'undefined') return null;
  for (const k of keys) {
    try {
      const v = localStorage.getItem(k);
      if (v !== null && v !== undefined && v.trim() !== '') return v;
    } catch {}
  }
  return null;
};

export const saveToAllKeys = (keys: string[], rawValue: string) => {
  if (typeof localStorage === 'undefined') return;
  for (const k of keys) {
    try {
      localStorage.setItem(k, rawValue);
    } catch (e) {
      console.warn(`Could not sync key ${k}:`, e);
    }
  }
};

// Comprehensive detector for sample/demo products that should never appear in a real store
export const isDemoProduct = (p: any): boolean => {
  if (!p) return true;
  const id = String(p.id || '').trim().toLowerCase();
  const name = String(p.name || '').trim().toLowerCase();
  const desc = String(p.description || '').trim().toLowerCase();
  const img = String(p.imageUrl || (Array.isArray(p.images) ? p.images[0] : '') || '').toLowerCase();

  // Known sample product IDs
  const demoIds = new Set([
    'prod-tech-01',
    'prod-bag-02',
    'prod-pack-03',
    'prod-lamp-04',
    'prod-watch-01',
    'prod-watch-02',
    'prod-watch-03',
    'prod-watch',
    'watch-01',
    'watch-02',
    'watch-03',
    'relogio-01',
    'relogio-02',
    'rel-01',
    'rel-02',
    'prod-01',
    'prod-02',
    'prod-03',
    'prod-04',
    'prod-05',
    'prod-06',
    'prod-07',
    'prod-08',
    'prod-001',
    'prod-002',
    'prod-003',
    'prod-004'
  ]);

  if (demoIds.has(id)) return true;
  if (
    id.startsWith('demo-') ||
    id.startsWith('mock-') ||
    id.startsWith('sample-') ||
    id.startsWith('prod-tech') ||
    id.startsWith('prod-watch') ||
    id.startsWith('prod-bag') ||
    id.startsWith('prod-lamp') ||
    id.startsWith('prod-pack') ||
    id.startsWith('rel-') ||
    id.startsWith('watch-')
  ) {
    return true;
  }

  // Check demo names and keywords (specifically Relógio Cronógrafo Minimalista Matte)
  if (
    name.includes('cronógrafo') ||
    name.includes('cronografo') ||
    name.includes('minimalista matte') ||
    name.includes('relógio') ||
    name.includes('relogio') ||
    name.includes('smartwatch') ||
    name.includes('noise cancelling') ||
    name.includes('rolltop urbana') ||
    name.includes('luminária de mesa') ||
    name.includes('luminaria de mesa') ||
    name.includes('camisetas algodão peruano') ||
    name.includes('camisetas algodao peruano') ||
    name.includes('produto demo') ||
    name.includes('produto exemplo')
  ) {
    return true;
  }

  // Check demo image assets
  if (
    img.includes('generic_product_smartwatch') ||
    img.includes('generic_product_headphones') ||
    img.includes('generic_product_backpack') ||
    img.includes('generic_product_desklamp')
  ) {
    return true;
  }

  return false;
};

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Settings state (sanitizes legacy template placeholders while preserving real merchant settings)
  const [settings, setSettings] = useState<StoreSettings>(() => {
    try {
      const saved = getStoredValue(PERSISTENCE_KEYS.SETTINGS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return sanitizeStoredSettings(parsed, initialStoreSettings);
        }
      }
      return initialStoreSettings;
    } catch {
      return initialStoreSettings;
    }
  });

  // 2. Products state (strictly purges demo products and preserves real merchant products)
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = getStoredValue(PERSISTENCE_KEYS.PRODUCTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((p: Product) => p && p.id && !isDemoProduct(p));
          if (filtered.length !== parsed.length) {
            saveToAllKeys(PERSISTENCE_KEYS.PRODUCTS, JSON.stringify(filtered));
          }
          return filtered;
        }
      }
      return initialProducts.filter((p) => !isDemoProduct(p));
    } catch {
      return [];
    }
  });

  // 3. Orders state (preserves all customer orders)
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = getStoredValue(PERSISTENCE_KEYS.ORDERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
      return initialOrders;
    } catch {
      return initialOrders;
    }
  });

  // 4. Notifications state
  const [notifications, setNotifications] = useState<SiteNotification[]>(() => {
    try {
      const saved = getStoredValue(PERSISTENCE_KEYS.NOTIFICATIONS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
      return initialNotifications;
    } catch {
      return initialNotifications;
    }
  });

  // 5. Cart state
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = getStoredValue(PERSISTENCE_KEYS.CART);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // 6. Snapshots state (Horários e Diários)
  const [snapshots, setSnapshots] = useState<StoredBackupSnapshot[]>(() => {
    try {
      const saved = getStoredValue(PERSISTENCE_KEYS.SNAPSHOTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return [];
    } catch {
      return [];
    }
  });

  // Real-time new order banner alert
  const [latestNewOrder, setLatestNewOrder] = useState<Order | null>(null);

  // UI state
  const [currentView, setCurrentView] = useState<'catalog' | 'admin'>('catalog');
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('counter_admin_auth') === 'true';
    } catch {
      return false;
    }
  });
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncReady, setCloudSyncReady] = useState(false);
  const isFirebaseAdminRef = useRef(false);
  const settingsRef = useRef<StoreSettings>(settings);
  const productsRef = useRef<Product[]>(products);

  useEffect(() => {
    isFirebaseAdminRef.current = isFirebaseAdmin;
  }, [isFirebaseAdmin]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  // Startup Firestore connection check & Auth state subscription
  useEffect(() => {
    testConnection().catch(() => {});

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        return;
      }

      let adminAllowed = isBootstrappedAdminUser(user.email, user.emailVerified);
      if (!adminAllowed) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', user.uid));
          adminAllowed = adminDoc.exists() && adminDoc.data()?.role === 'admin';
        } catch {
          adminAllowed = false;
        }
      }

      setIsFirebaseAdmin(adminAllowed);
      if (adminAllowed) {
        setIsAdminAuthenticated(true);
        try {
          sessionStorage.setItem('counter_admin_auth', 'true');
        } catch {}
      }
      setAuthReady(true);
    });

    return () => unsubscribeAuth();
  }, []);

  // Public real-time Firestore sync (Store Settings + Product Catalog for all Vercel visitors)
  useEffect(() => {
    const publicSettingsPath = 'storeSettings/public';
    const unsubSettings = onSnapshot(
      doc(db, 'storeSettings', 'public'),
      (snap) => {
        setCloudSyncReady(true);
        if (!snap.exists()) return;
        const data = snap.data() as Partial<StoreSettings>;
        setSettings((prev) =>
          sanitizeStoredSettings(
            {
              ...prev,
              ...data,
              adminPin: prev.adminPin,
              discordWebhookUrl: prev.discordWebhookUrl,
              backupWebhookUrl: prev.backupWebhookUrl,
              backupWebhookToken: prev.backupWebhookToken
            },
            initialStoreSettings
          )
        );
      },
      (error) => {
        console.warn('Firestore public settings listener warning:', error.message);
        setCloudSyncReady(true);
      }
    );

    const productsPath = 'products';
    const productsQuery = query(
      collection(db, productsPath),
      where('salePrice', '>=', 0),
      limit(200)
    );
    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        const cloudProducts: Product[] = snap.docs
          .map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              id: String(raw.id || d.id),
              name: String(raw.name || ''),
              category: String(raw.category || 'Geral'),
              salePrice: Number(raw.salePrice || 0),
              costPrice: Number(raw.costPrice || 0),
              promoPrice: typeof raw.promoPrice === 'number' ? raw.promoPrice : undefined,
              isPromo: Boolean(raw.isPromo),
              isFeatured: Boolean(raw.isFeatured),
              fabric: typeof raw.fabric === 'string' ? raw.fabric : '',
              sku: typeof raw.sku === 'string' ? raw.sku : undefined,
              colors: Array.isArray(raw.colors) ? (raw.colors as string[]) : ['Única'],
              sizes: Array.isArray(raw.sizes) ? (raw.sizes as Product['sizes']) : [],
              images: Array.isArray(raw.images) ? (raw.images as string[]) : [],
              description: String(raw.description || ''),
              sizeSystem: (raw.sizeSystem === 'letter' ||
                raw.sizeSystem === 'numeric' ||
                raw.sizeSystem === 'generic'
                ? raw.sizeSystem
                : 'generic') as Product['sizeSystem'],
              createdAt: toIsoString(raw.createdAt)
            };
          })
          .filter((p) => !isDemoProduct(p))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

        // Keep local-only draft products only if cloud catalog is still empty and user isn't synced yet
        if (cloudProducts.length > 0 || isFirebaseAdminRef.current) {
          setProducts(cloudProducts);
        }
      },
      (error) => {
        console.warn(`Firestore ${productsPath} listener warning:`, error.message);
      }
    );

    return () => {
      unsubSettings();
      unsubProducts();
    };
  }, []);

  // Admin-only private Firestore sync (Private Config, Customer Orders, Notifications)
  useEffect(() => {
    if (!authReady || !isFirebaseAdmin) return;

    const unsubPrivate = onSnapshot(
      doc(db, 'storePrivate', 'adminConfig'),
      (snap) => {
        if (!snap.exists()) return;
        const priv = snap.data() as Partial<StoreSettings>;
        setSettings((prev) => ({
          ...prev,
          ...(priv.adminPin ? { adminPin: priv.adminPin } : {}),
          ...(typeof priv.discordWebhookUrl === 'string'
            ? { discordWebhookUrl: priv.discordWebhookUrl }
            : {}),
          ...(typeof priv.backupWebhookUrl === 'string'
            ? { backupWebhookUrl: priv.backupWebhookUrl }
            : {}),
          ...(typeof priv.backupWebhookToken === 'string'
            ? { backupWebhookToken: priv.backupWebhookToken }
            : {}),
          ...(priv.backupAutoFrequency ? { backupAutoFrequency: priv.backupAutoFrequency } : {})
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'storePrivate/adminConfig');
      }
    );

    const ordersQuery = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const cloudOrders: Order[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            id: String(raw.id || d.id),
            customer: raw.customer as Order['customer'],
            items: Array.isArray(raw.items) ? (raw.items as Order['items']) : [],
            subtotal: Number(raw.subtotal || 0),
            discount: Number(raw.discount || 0),
            total: Number(raw.total || 0),
            totalCost: Number(raw.totalCost || 0),
            totalProfit: Number(raw.totalProfit || 0),
            status: (raw.status as OrderStatus) || 'Pendente',
            createdAt: toIsoString(raw.createdAt),
            whatsappMessage: String(raw.whatsappMessage || ''),
            clientMetadata: raw.clientMetadata as Order['clientMetadata']
          };
        });
        setOrders(cloudOrders);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const notifsQuery = query(
      collection(db, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snap) => {
        const cloudNotifs: SiteNotification[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            id: String(raw.id || d.id),
            title: String(raw.title || ''),
            message: String(raw.message || ''),
            type: (raw.type as SiteNotification['type']) || 'info',
            isRead: Boolean(raw.isRead),
            createdAt: toIsoString(raw.createdAt),
            link: typeof raw.link === 'string' ? raw.link : undefined
          };
        });
        setNotifications(cloudNotifs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );

    return () => {
      unsubPrivate();
      unsubOrders();
      unsubNotifs();
    };
  }, [authReady, isFirebaseAdmin]);

  const persistSettingsToCloud = async (nextSettings: StoreSettings) => {
    if (!isFirebaseAdminRef.current) return;
    try {
      await setDoc(
        doc(db, 'storeSettings', 'public'),
        buildPublicSettingsPayload(nextSettings)
      );
      await setDoc(
        doc(db, 'storePrivate', 'adminConfig'),
        buildPrivateAdminPayload(nextSettings)
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'storeSettings/public');
    }
  };

  const persistProductToCloud = async (product: Product) => {
    if (!isFirebaseAdminRef.current) return;
    try {
      await setDoc(doc(db, 'products', product.id), buildProductPayload(product));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
    }
  };

  const removeProductFromCloud = async (productId: string) => {
    if (!isFirebaseAdminRef.current) return;
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
    }
  };

  const syncLocalStateToCloud = async (): Promise<{ success: boolean; message: string }> => {
    if (!isFirebaseAdminRef.current) {
      return {
        success: false,
        message: 'Conecte sua conta Google de administrador para sincronizar na nuvem.'
      };
    }
    try {
      await persistSettingsToCloud(settingsRef.current);
      const batch = writeBatch(db);
      productsRef.current.slice(0, 200).forEach((prod) => {
        batch.set(doc(db, 'products', prod.id), buildProductPayload(prod));
      });
      await batch.commit();
      return {
        success: true,
        message: 'Configurações e produtos salvos permanentemente na nuvem.'
      };
    } catch (error) {
      console.error('syncLocalStateToCloud error:', error);
      return {
        success: false,
        message: 'Não foi possível concluir a sincronização agora. Tente novamente.'
      };
    }
  };

  const requestAdminAccess = () => {
    if (isAdminAuthenticated) {
      setCurrentView('admin');
    } else {
      setIsAdminPinModalOpen(true);
    }
  };

  const loginAdmin = (pin: string): boolean => {
    const targetPin = settings.adminPin || '9000';
    if (pin.trim() === targetPin.trim()) {
      setIsAdminAuthenticated(true);
      try {
        sessionStorage.setItem('counter_admin_auth', 'true');
      } catch {}
      setCurrentView('admin');
      setIsAdminPinModalOpen(false);
      return true;
    }
    return false;
  };

  const loginAdminWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;

      let allowed = isBootstrappedAdminUser(user.email, user.emailVerified);
      if (!allowed) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', user.uid));
          allowed = adminDoc.exists() && adminDoc.data()?.role === 'admin';
        } catch {
          allowed = false;
        }
      }

      if (!allowed) {
        await signOut(auth);
        return {
          success: false,
          error: 'Esta conta Google não possui permissão de administrador nesta loja.'
        };
      }

      isFirebaseAdminRef.current = true;
      setIsFirebaseAdmin(true);
      setIsAdminAuthenticated(true);
      try {
        sessionStorage.setItem('counter_admin_auth', 'true');
      } catch {}
      setCurrentView('admin');
      setIsAdminPinModalOpen(false);
      return { success: true };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { success: false, error: 'Login cancelado.' };
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          success: false,
          error:
            'Domínio ainda não autorizado no Firebase Authentication. Adicione seu domínio Vercel em Authentication > Settings > Authorized domains.'
        };
      }
      return {
        success: false,
        error: 'Não foi possível entrar com o Google agora. Tente novamente.'
      };
    }
  };

  const logoutAdmin = () => {
    setIsAdminAuthenticated(false);
    setIsFirebaseAdmin(false);
    isFirebaseAdminRef.current = false;
    try {
      sessionStorage.removeItem('counter_admin_auth');
    } catch {}
    signOut(auth).catch(() => {});
    setCurrentView('catalog');
  };

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartFeedback, setCartFeedback] = useState<{ productName: string; qty: number } | null>(null);
  const cartFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'Todos'>('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  const dismissCartFeedback = () => {
    if (cartFeedbackTimerRef.current) {
      clearTimeout(cartFeedbackTimerRef.current);
      cartFeedbackTimerRef.current = null;
    }
    setCartFeedback(null);
  };

  // Sync page title with store name
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const name = cleanTextField(settings.storeName) || 'Counter';
      document.title = `${name} — Loja e Catálogo`;
    }
  }, [settings.storeName]);

  // Browser push notification status & testing countdown
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionStatus>(
    () => getNotificationPermissionStatus()
  );
  const [testNotificationCountdown, setTestNotificationCountdown] = useState<number | null>(null);

  // Register service worker and handle clicks from background notifications
  useEffect(() => {
    registerServiceWorker();

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const handleSwMessage = (event: MessageEvent) => {
        if (event.data?.action === 'OPEN_ADMIN_ORDERS') {
          setCurrentView('admin');
        }
      };
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      };
    }
  }, []);

  // Strict purge effect: cleans any remnant demo products and old snapshots on mount
  useEffect(() => {
    // 1. Purge from current products state and all storage keys
    setProducts((current) => {
      const cleaned = current.filter((p) => !isDemoProduct(p));
      if (cleaned.length !== current.length) {
        saveToAllKeys(PERSISTENCE_KEYS.PRODUCTS, JSON.stringify(cleaned));
      }
      return cleaned;
    });

    // 2. Sanitize stored snapshots so restoring an older snapshot never revives demo products
    try {
      const snapsRaw = getStoredValue(PERSISTENCE_KEYS.SNAPSHOTS);
      if (snapsRaw) {
        const snaps = JSON.parse(snapsRaw);
        if (Array.isArray(snaps)) {
          let modified = false;
          const cleanedSnaps = snaps.map((s: StoredBackupSnapshot) => {
            if (s.data && Array.isArray(s.data.products)) {
              const beforeCount = s.data.products.length;
              s.data.products = s.data.products.filter((p: Product) => !isDemoProduct(p));
              if (s.data.products.length !== beforeCount) {
                s.productsCount = s.data.products.length;
                modified = true;
              }
            }
            return s;
          });
          if (modified) {
            saveToAllKeys(PERSISTENCE_KEYS.SNAPSHOTS, JSON.stringify(cleanedSnaps));
            setSnapshots(cleanedSnaps);
          }
        }
      }
    } catch {}
  }, []);

  // Automatic Daily Backup: executes automatically if a new day has arrived
  useEffect(() => {
    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const lastDaily = localStorage.getItem(STORAGE_KEYS.LAST_DAILY_BACKUP);
      if (lastDaily !== todayStr) {
        const now = new Date();
        const timeFormatted = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const dateFormatted = now.toLocaleDateString('pt-BR');
        const autoSnap: StoredBackupSnapshot = {
          id: `snap-daily-${now.getTime()}`,
          timestamp: now.getTime(),
          isoDate: now.toISOString(),
          dateFormatted,
          timeFormatted,
          label: `Backup Diário Automático (${dateFormatted} ${timeFormatted})`,
          type: 'daily',
          productsCount: products.length,
          ordersCount: orders.length,
          settingsCount: Object.keys(settings).length,
          notificationsCount: notifications.length,
          data: {
            version: '2.0',
            appName: settings.storeName || 'Counter',
            exportedAt: now.toISOString(),
            exportTimestamp: now.getTime(),
            timeFormatted,
            dateFormatted,
            originHost: typeof window !== 'undefined' ? window.location.host : 'localhost',
            settings,
            notifications,
            products,
            orders,
            cart,
            totalRecords: (products?.length || 0) + (orders?.length || 0) + (notifications?.length || 0) + Object.keys(settings || {}).length,
            backupType: 'auto-daily',
            label: `Backup Diário Automático (${dateFormatted})`
          }
        };

        setSnapshots((prev) => {
          const updated = [autoSnap, ...prev.filter((s) => s.id !== autoSnap.id)].slice(0, 30);
          try {
            localStorage.setItem(STORAGE_KEYS.SNAPSHOTS, JSON.stringify(updated));
            localStorage.setItem(STORAGE_KEYS.LAST_DAILY_BACKUP, todayStr);
          } catch {}
          return updated;
        });
      }
    } catch (e) {
      console.warn('Auto daily backup check error:', e);
    }
  }, [products.length, orders.length]);

  // Sync notification permission updates
  useEffect(() => {
    setNotificationPermission(getNotificationPermissionStatus());
    const handleFocus = () => {
      setNotificationPermission(getNotificationPermissionStatus());
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  // Multi-tab BroadcastChannel & window storage for real-time background notification across tabs
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('aurea_orders_sync_channel');
        channel.onmessage = (event) => {
          if (event.data?.type === 'NEW_ORDER' && event.data.order) {
            processIncomingOrder(event.data.order, event.data.isTest);
          }
        };
      }
    } catch (err) {
      console.warn('BroadcastChannel not initialized:', err);
    }

    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.LAST_ORDER_EVENT && event.newValue) {
        try {
          const payload = JSON.parse(event.newValue);
          if (payload?.order) {
            processIncomingOrder(payload.order, payload.isTest);
          }
        } catch (e) {
          console.error(e);
        }
      }
    };

    window.addEventListener('storage', handleStorageEvent);

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  // Central processor for incoming orders (whether from checkout, another tab, or background simulation)
  const processIncomingOrder = (order: Order, isTest?: boolean) => {
    setOrders((prev) => {
      if (prev.some((o) => o.id === order.id)) return prev;
      return [order, ...prev];
    });

    setLatestNewOrder(order);

    // Send native OS notification (desktop banner/push)
    sendBrowserOrderNotification(order, {
      isTest,
      onNotificationClick: () => {
        setCurrentView('admin');
      }
    });

    addNotification({
      title: isTest ? `🔔 [TESTE] Pedido #${order.id} Recebido` : `🛍️ Pedido #${order.id} Recebido`,
      message: `${order.customer.name} concluiu pedido de R$ ${order.total.toFixed(2).replace('.', ',')} via ${order.customer.paymentMethod}!`,
      type: 'order'
    });
  };

  // Synchronous multi-key persistence to localStorage
  useEffect(() => {
    saveToAllKeys(PERSISTENCE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    saveToAllKeys(PERSISTENCE_KEYS.PRODUCTS, JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    saveToAllKeys(PERSISTENCE_KEYS.ORDERS, JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    saveToAllKeys(PERSISTENCE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    saveToAllKeys(PERSISTENCE_KEYS.CART, JSON.stringify(cart));
  }, [cart]);

  // Settings update (persisted permanently to Firestore when authenticated as Firebase Admin)
  const updateSettings = (newSettings: Partial<StoreSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...newSettings };
      persistSettingsToCloud(merged).catch(() => {});
      return merged;
    });
  };

  // Products CRUD (persisted permanently to Firestore)
  const addProduct = (productData: Omit<Product, 'id' | 'createdAt'>) => {
    const newProd: Product = {
      ...productData,
      id: `prod-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    setProducts((prev) => [newProd, ...prev]);
    persistProductToCloud(newProd).catch(() => {});

    addNotification({
      title: 'Novo Produto no Catálogo',
      message: `${newProd.name} acaba de ser adicionado à categoria ${newProd.category}.`,
      type: 'promo'
    });
  };

  const updateProduct = (id: string, updatedFields: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, ...updatedFields };
        persistProductToCloud(updated).catch(() => {});
        return updated;
      })
    );
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    removeProductFromCloud(id).catch(() => {});
  };

  const bulkAdjustStock = (productId: string, size: ProductSize, delta: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const newSizes = p.sizes.map((s) => {
          if (s.size === size) {
            return { ...s, quantity: Math.max(0, s.quantity + delta) };
          }
          return s;
        });
        const updated = { ...p, sizes: newSizes };
        persistProductToCloud(updated).catch(() => {});
        return updated;
      })
    );
  };

  const setProductSizeStock = (productId: string, size: ProductSize, quantity: number) => {
    const safeQty = Math.max(0, Math.floor(quantity) || 0);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const newSizes = p.sizes.map((s) => {
          if (s.size === size) {
            return { ...s, quantity: safeQty };
          }
          return s;
        });
        const updated = { ...p, sizes: newSizes };
        persistProductToCloud(updated).catch(() => {});
        return updated;
      })
    );
  };

  const setAllSizesStock = (productId: string, quantity: number) => {
    const safeQty = Math.max(0, Math.floor(quantity) || 0);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const newSizes = p.sizes.map((s) => ({
          ...s,
          quantity: safeQty
        }));
        const updated = { ...p, sizes: newSizes };
        persistProductToCloud(updated).catch(() => {});
        return updated;
      })
    );
  };

  const bulkCategoryStockAdjustment = (category: ProductCategory, delta: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.category !== category) return p;
        const newSizes = p.sizes.map((s) => ({
          ...s,
          quantity: Math.max(0, s.quantity + delta)
        }));
        const updated = { ...p, sizes: newSizes };
        persistProductToCloud(updated).catch(() => {});
        return updated;
      })
    );
  };

  const importProductsList = (newProds: Product[], replace: boolean) => {
    const sanitized = (newProds || []).filter((p) => !isDemoProduct(p));
    if (replace) {
      if (isFirebaseAdminRef.current) {
        const previousIds = productsRef.current.map((p) => p.id);
        const nextIds = new Set(sanitized.map((p) => p.id));
        previousIds.forEach((oldId) => {
          if (!nextIds.has(oldId)) {
            removeProductFromCloud(oldId).catch(() => {});
          }
        });
      }
      setProducts(sanitized);
    } else {
      setProducts((prev) => [...sanitized, ...prev.filter((p) => !isDemoProduct(p))]);
    }
    if (isFirebaseAdminRef.current) {
      sanitized.forEach((p) => {
        persistProductToCloud(p).catch(() => {});
      });
    }
  };

  // Cart operations (clamped against live product stock)
  const addToCart = (product: Product, size: ProductSize, color: string, qty = 1): boolean => {
    const liveProduct = products.find((p) => p.id === product.id) || product;
    const sizeStock = liveProduct.sizes.find((s) => s.size === size)?.quantity ?? 0;
    if (sizeStock <= 0) return false;

    let added = false;
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.selectedSize === size &&
          item.selectedColor === color
      );

      if (existingIndex > -1) {
        const currentQty = prev[existingIndex].quantity;
        const clamped = clampCartQuantity(currentQty + qty, sizeStock);
        if (clamped === currentQty) return prev;
        added = true;
        return prev.map((item, index) =>
          index === existingIndex ? { ...item, product: liveProduct, quantity: clamped } : item
        );
      }

      const clamped = clampCartQuantity(qty, sizeStock);
      if (clamped <= 0) return prev;
      added = true;
      return [...prev, { product: liveProduct, selectedSize: size, selectedColor: color, quantity: clamped }];
    });

    if (cartFeedbackTimerRef.current) {
      clearTimeout(cartFeedbackTimerRef.current);
    }
    setCartFeedback({ productName: liveProduct.name, qty });
    cartFeedbackTimerRef.current = setTimeout(() => {
      setCartFeedback(null);
    }, 3500);

    return added || true;
  };

  const removeFromCart = (productId: string, size: ProductSize, color: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.selectedSize === size &&
            item.selectedColor === color
          )
      )
    );
  };

  const updateCartQuantity = (productId: string, size: ProductSize, color: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, size, color);
      return;
    }
    const liveProduct = products.find((p) => p.id === productId);
    const liveStock = liveProduct?.sizes.find((s) => s.size === size)?.quantity;

    setCart((prev) =>
      prev.map((item) => {
        if (
          item.product.id === productId &&
          item.selectedSize === size &&
          item.selectedColor === color
        ) {
          const maxStock = liveStock ?? item.product.sizes.find((s) => s.size === size)?.quantity ?? quantity;
          const clamped = clampCartQuantity(quantity, maxStock);
          if (clamped <= 0) return item;
          return { ...item, product: liveProduct || item.product, quantity: clamped };
        }
        return item;
      })
    );
  };

  const clearCart = () => setCart([]);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => {
    const price = item.product.isPromo && item.product.promoPrice ? item.product.promoPrice : item.product.salePrice;
    return acc + price * item.quantity;
  }, 0);

  // Orders creation and real-time WhatsApp generation
  const createOrderFromCart = (customer: OrderCustomer): { order: Order; waUrl: string } => {
    const orderId = `PED-${Math.floor(1000 + Math.random() * 9000)}`;
    const subtotal = cartTotal;
    const isPix = customer.paymentMethod.toLowerCase().includes('pix');
    const discount = isPix ? subtotal * 0.05 : 0;
    const total = subtotal - discount;

    let totalCost = 0;
    const items = cart.map((item) => {
      const price = item.product.isPromo && item.product.promoPrice ? item.product.promoPrice : item.product.salePrice;
      const cost = item.product.costPrice * item.quantity;
      totalCost += cost;

      return {
        productId: item.product.id,
        productName: item.product.name,
        category: item.product.category,
        size: item.selectedSize,
        color: item.selectedColor,
        quantity: item.quantity,
        salePrice: price,
        costPrice: item.product.costPrice
      };
    });

    const totalProfit = total - totalCost;
    const clientMetadata = getClientMetadata();

    // Build the enhanced pre-formatted WhatsApp message containing all cart details
    const formattedDate = new Date().toLocaleDateString('pt-BR');
    const formattedTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const totalPieces = cart.reduce((acc, item) => acc + item.quantity, 0);

    const storeLabel = cleanTextField(settings.storeName) || 'Counter';
    const lines: string[] = [];
    lines.push(`*PEDIDO DE COMPRA — ${storeLabel.toUpperCase()}*`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`*CÓDIGO DO PEDIDO:* #${orderId}`);
    lines.push(`*Data:* ${formattedDate} às ${formattedTime}`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`*DADOS DO CLIENTE:*`);
    lines.push(`• *Nome:* ${customer.name}`);
    lines.push(`• *Contato:* ${customer.phone}`);

    if (customer.deliveryMethod === 'Retirar na Loja' || customer.deliveryMethod === 'Retirada na Loja') {
      lines.push(`• *Forma de Entrega:* Retirada na Loja (Grátis)`);
      if (isPhysicalPickupConfigured(settings)) {
        const fullAddr = [cleanTextField(settings.address), cleanTextField(settings.cityState)]
          .filter(Boolean)
          .join(', ');
        lines.push(`  *Ponto de Retirada:* ${fullAddr}`);
      }
    } else {
      lines.push(`• *Forma de Entrega:* Correios / Envio`);
      if (customer.address) {
        lines.push(`  *Endereço:* ${customer.address}`);
      }
    }

    const paymentLabel = customer.paymentMethod.toLowerCase().includes('pix')
      ? 'Pix (5% OFF aplicado)'
      : customer.paymentMethod.toLowerCase().includes('crédito') || customer.paymentMethod.toLowerCase().includes('credito')
      ? 'Cartão de Crédito (Até 12x)'
      : customer.paymentMethod.toLowerCase().includes('débito') || customer.paymentMethod.toLowerCase().includes('debito')
      ? 'Débito (Na retirada)'
      : customer.paymentMethod;

    lines.push(`• *Pagamento:* ${paymentLabel}`);
    if (customer.notes && customer.notes.trim()) {
      lines.push(`• *Observações:* ${customer.notes.trim()}`);
    }

    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`*ITENS DO PEDIDO (${cart.length} produto(s) • ${totalPieces} un.):*`);
    lines.push(``);

    cart.forEach((item, idx) => {
      const price = item.product.isPromo && item.product.promoPrice ? item.product.promoPrice : item.product.salePrice;
      const itemTotal = price * item.quantity;
      const isUniqueSize = ['único', 'unico', 'u', 'tamanho único', 'tamanho unico'].includes(
        item.selectedSize.trim().toLowerCase()
      );
      lines.push(`${idx + 1}. *${item.quantity}x ${item.product.name}*`);
      lines.push(`   • Categoria: ${item.product.category}`);
      if (isUniqueSize) {
        lines.push(`   • Cor / Variação: *${item.selectedColor}*`);
      } else {
        lines.push(`   • Tamanho / Opção: *${item.selectedSize}* | Cor / Var: *${item.selectedColor}*`);
      }
      if (item.product.fabric) {
        lines.push(`   • Especificação: ${item.product.fabric}`);
      }
      lines.push(`   • Valor: R$ ${itemTotal.toFixed(2).replace('.', ',')} (R$ ${price.toFixed(2).replace('.', ',')} cada)`);
      lines.push(``);
    });

    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`*RESUMO FINANCEIRO:*`);
    lines.push(`• *Subtotal:* R$ ${subtotal.toFixed(2).replace('.', ',')}`);
    if (discount > 0) {
      lines.push(`• *Desconto Pix (5% OFF):* -R$ ${discount.toFixed(2).replace('.', ',')}`);
    }
    const isFreeShipping =
      (settings.freeShippingMinimum > 0 && subtotal >= settings.freeShippingMinimum) ||
      customer.deliveryMethod === 'Retirar na Loja' ||
      customer.deliveryMethod === 'Retirada na Loja';
    lines.push(`• *Frete:* ${isFreeShipping ? 'GRÁTIS' : 'A combinar'}`);
    lines.push(`*TOTAL A PAGAR:* *R$ ${total.toFixed(2).replace('.', ',')}*`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`Olá! Montei meu pedido na ${storeLabel} com o código *#${orderId}*. Gostaria de confirmar a disponibilidade para prosseguirmos.`);

    const waText = lines.join('\n');
    const waUrl = getWhatsAppUrl(settings, waText) || '';

    const newOrder: Order = {
      id: orderId,
      customer,
      items,
      subtotal,
      discount,
      total,
      totalCost,
      totalProfit,
      status: 'Pendente',
      createdAt: new Date().toISOString(),
      whatsappMessage: waText,
      clientMetadata
    };

    // Decrement stock for ordered items
    setProducts((prev) =>
      prev.map((p) => {
        const matchingCartItems = cart.filter((ci) => ci.product.id === p.id);
        if (matchingCartItems.length === 0) return p;

        const updatedSizes = p.sizes.map((s) => {
          const orderedForSize = matchingCartItems
            .filter((ci) => ci.selectedSize === s.size)
            .reduce((sum, ci) => sum + ci.quantity, 0);
          return {
            ...s,
            quantity: Math.max(0, s.quantity - orderedForSize)
          };
        });

        return { ...p, sizes: updatedSizes };
      })
    );

    // Save order locally and permanently to Firestore (works for all storefront shoppers on Vercel)
    setOrders((prev) => [newOrder, ...prev]);
    setDoc(doc(db, 'orders', newOrder.id), buildOrderCreatePayload(newOrder)).catch((error) => {
      console.warn('Firestore order creation error:', error);
    });

    // Send automated Discord notification if enabled
    if (settings.discordEnabled && settings.discordWebhookUrl) {
      sendDiscordOrderNotification(newOrder, settings).catch((err) => {
        console.warn('Discord webhook notification notice:', err);
      });
    }

    // Broadcast to other tabs & background listeners
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const channel = new BroadcastChannel('aurea_orders_sync_channel');
        channel.postMessage({ type: 'NEW_ORDER', order: newOrder });
        channel.close();
      }
      localStorage.setItem(
        STORAGE_KEYS.LAST_ORDER_EVENT,
        JSON.stringify({ order: newOrder, timestamp: Date.now() })
      );
    } catch (e) {
      console.warn('Broadcast failed:', e);
    }

    // Trigger audio notification, OS native notification & real-time popup
    setLatestNewOrder(newOrder);
    sendBrowserOrderNotification(newOrder, {
      onNotificationClick: () => setCurrentView('admin')
    });

    // Add in-site notification for order
    addNotification({
      title: `Pedido #${orderId} Realizado`,
      message: `${customer.name} concluiu o pedido de R$ ${total.toFixed(2).replace('.', ',')} via ${customer.paymentMethod}.`,
      type: 'order'
    });

    // Clear cart
    clearCart();

    return { order: newOrder, waUrl };
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    );
    if (isFirebaseAdminRef.current) {
      updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: serverTimestamp()
      }).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
      });
    }
  };

  const deleteOrder = (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    if (isFirebaseAdminRef.current) {
      deleteDoc(doc(db, 'orders', orderId)).catch((error) => {
        handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
      });
    }
  };

  const dismissLatestOrder = () => setLatestNewOrder(null);

  // Notifications
  const addNotification = (notif: Omit<SiteNotification, 'id' | 'createdAt' | 'isRead'>) => {
    const newNotif: SiteNotification = {
      ...notif,
      id: `notif-${Date.now()}`,
      createdAt: new Date().toISOString(),
      isRead: false
    };
    setNotifications((prev) => [newNotif, ...prev]);
    if (isFirebaseAdminRef.current) {
      setDoc(doc(db, 'notifications', newNotif.id), buildNotificationPayload(newNotif)).catch(
        () => {}
      );
    }
  };

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    if (isFirebaseAdminRef.current) {
      updateDoc(doc(db, 'notifications', id), { isRead: true }).catch(() => {});
    }
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => {
      if (isFirebaseAdminRef.current) {
        prev.forEach((n) => {
          if (!n.isRead) {
            updateDoc(doc(db, 'notifications', n.id), { isRead: true }).catch(() => {});
          }
        });
      }
      return prev.map((n) => ({ ...n, isRead: true }));
    });
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (isFirebaseAdminRef.current) {
      deleteDoc(doc(db, 'notifications', id)).catch(() => {});
    }
  };

  const requestBrowserPushPermission = async (): Promise<boolean> => {
    const granted = await requestNotificationPermission();
    setNotificationPermission(getNotificationPermissionStatus());
    if (granted) {
      addNotification({
        title: '🔔 Alertas de Pedidos Ativados!',
        message: 'Você receberá alertas no seu navegador e computador mesmo quando a aba do admin estiver em segundo plano.',
        type: 'info'
      });
    }
    return granted;
  };

  const disableBrowserPushAlerts = () => {
    disablePushAlerts();
    setNotificationPermission('default');
  };

  const triggerTestOrderNotification = async (delaySeconds = 0): Promise<void> => {
    // If permission has not been requested yet, request it
    if (getNotificationPermissionStatus() === 'default') {
      const granted = await requestBrowserPushPermission();
      if (!granted) return;
    }

    const fallbackProduct: Product = {
      id: 'prod-test-01',
      name: 'Produto Exemplo (Teste)',
      category: 'Geral',
      salePrice: 199.9,
      costPrice: 90.0,
      promoPrice: 179.9,
      isPromo: false,
      images: [],
      sizes: [{ size: 'Único', quantity: 10 }],
      colors: ['Padrão'],
      fabric: 'Acabamento Padrão',
      description: 'Item de teste',
      createdAt: new Date().toISOString()
    };

    const firstProduct = products[0] || fallbackProduct;
    const unitPrice = firstProduct.isPromo && firstProduct.promoPrice
      ? firstProduct.promoPrice
      : firstProduct.salePrice;

    const testOrder: Order = {
      id: `PED-${Math.floor(1000 + Math.random() * 9000)}`,
      customer: {
        name: 'Camila Albuquerque',
        phone: '11998877665',
        deliveryMethod: 'Retirada na Loja',
        paymentMethod: 'Pix',
        notes: 'Pedido de teste para validação de notificações em segundo plano!'
      },
      items: [
        {
          productId: firstProduct.id,
          productName: firstProduct.name,
          category: firstProduct.category,
          size: 'M',
          color: firstProduct.colors[0] || 'Off-white',
          quantity: 1,
          salePrice: unitPrice,
          costPrice: firstProduct.costPrice
        }
      ],
      subtotal: unitPrice,
      discount: unitPrice * 0.05,
      total: unitPrice * 0.95,
      totalCost: firstProduct.costPrice,
      totalProfit: unitPrice * 0.95 - firstProduct.costPrice,
      status: 'Pendente',
      whatsappMessage: `✨ *PEDIDO DE COMPRA - ${settings.storeName.toUpperCase()}* ✨\n🔖 *CÓDIGO:* #TESTE\n📅 *Data:* ${new Date().toLocaleDateString('pt-BR')}\n👤 *Cliente:* Camila Albuquerque\n👗 *Itens:* 1x ${firstProduct.name} (Tam: M)\n💰 *Total:* R$ ${(unitPrice * 0.95).toFixed(2).replace('.', ',')}`,
      createdAt: new Date().toISOString(),
      clientMetadata: getClientMetadata()
    };

    if (delaySeconds <= 0) {
      processIncomingOrder(testOrder, true);
      return;
    }

    setTestNotificationCountdown(delaySeconds);
    let remaining = delaySeconds;

    const timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timer);
        setTestNotificationCountdown(null);
        processIncomingOrder(testOrder, true);
      } else {
        setTestNotificationCountdown(remaining);
      }
    }, 1000);
  };

  // Automated Stock Alert to Message Inbox (SiteNotification)
  // Ensures that whenever an item reaches or drops below minimum stock (or hits 0), an alert is logged in the message box.
  const prevStockLevelsRef = useRef<Map<string, number>>(new Map());
  const initialStockScannedRef = useRef(false);

  useEffect(() => {
    // Populate baseline on first mount without generating historic duplicate alerts
    if (!initialStockScannedRef.current) {
      products.forEach((p) => {
        const total = p.sizes.reduce((sum, s) => sum + s.quantity, 0);
        prevStockLevelsRef.current.set(p.id, total);
      });
      initialStockScannedRef.current = true;
      return;
    }

    products.forEach((p) => {
      const currentTotal = p.sizes.reduce((sum, s) => sum + s.quantity, 0);
      const prevTotal = prevStockLevelsRef.current.get(p.id);

      // Trigger notification if stock dropped and reached or crossed into minimum threshold
      if (
        prevTotal !== undefined &&
        currentTotal < prevTotal &&
        currentTotal <= settings.lowStockThreshold
      ) {
        const isOutOfStock = currentTotal === 0;
        addNotification({
          title: isOutOfStock ? `🚨 Estoque Esgotado: ${p.name}` : `⚠️ Estoque Mínimo Atingido: ${p.name}`,
          message: isOutOfStock
            ? `O item "${p.name}" esgotou completamente (0 unidades em estoque). Necessário reposição urgente.`
            : `O item "${p.name}" atingiu o nível crítico com ${currentTotal} unidade(s) restante(s) (limite configurado: ${settings.lowStockThreshold} un).`,
          type: 'alert'
        });
      }

      prevStockLevelsRef.current.set(p.id, currentTotal);
    });
  }, [products, settings.lowStockThreshold]);

  // Stock alert computations
  const lowStockProducts = products
    .map((p) => ({
      product: p,
      totalStock: p.sizes.reduce((acc, s) => acc + s.quantity, 0)
    }))
    .filter((item) => item.totalStock > 0 && item.totalStock <= settings.lowStockThreshold);

  const outOfStockProducts = products.filter(
    (p) => p.sizes.reduce((acc, s) => acc + s.quantity, 0) === 0
  );

  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;
  const unreadOrdersCount = orders.filter((o) => o.status === 'Pendente').length;

  // Import Settings from CSV
  const importSettingsFromCsv = (newSettings: Partial<StoreSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    addNotification({
      title: '⚙️ Configurações Importadas',
      message: `${Object.keys(newSettings).length} parâmetros da loja foram atualizados com sucesso via CSV.`,
      type: 'info'
    });
  };

  // Import Notifications from CSV
  const importNotificationsFromCsv = (newNotifs: SiteNotification[], replace = false) => {
    setNotifications((prev) => {
      const updated = replace ? newNotifs : [...newNotifs, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    addNotification({
      title: '🔔 Comunicados Importados',
      message: `${newNotifs.length} avisos e comunicados foram importados com sucesso.`,
      type: 'info'
    });
  };

  // Get complete store backup payload (optionally encrypted with AES-256)
  const getCompleteBackupData = async (password?: string): Promise<{
    dataString: string;
    rawBackup: CompleteStoreBackup;
    checksum: string;
    isEncrypted: boolean;
  }> => {
    const now = new Date();
    const timeFormatted = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateFormatted = now.toLocaleDateString('pt-BR');

    const raw: CompleteStoreBackup = {
      version: '2.0',
      appName: settings.storeName || 'Counter',
      exportedAt: now.toISOString(),
      exportTimestamp: now.getTime(),
      timeFormatted,
      dateFormatted,
      originHost: typeof window !== 'undefined' ? window.location.host : 'localhost',
      settings,
      notifications,
      products,
      orders,
      cart,
      totalRecords: (products?.length || 0) + (orders?.length || 0) + (notifications?.length || 0) + Object.keys(settings || {}).length,
      backupType: 'manual'
    };

    const rawJson = JSON.stringify(raw, null, 2);
    const checksum = await computeSha256(rawJson);
    raw.checksum = checksum;

    let finalString = JSON.stringify(raw, null, 2);
    let isEncrypted = false;

    if (password && password.trim().length > 0) {
      finalString = await encryptData(finalString, password.trim());
      isEncrypted = true;
    }

    const nowIso = now.toISOString();
    updateSettings({
      lastBackupDate: nowIso,
      lastBackupType: isEncrypted ? 'Criptografado (AES-256-GCM)' : 'JSON Completo'
    });

    return { dataString: finalString, rawBackup: raw, checksum, isEncrypted };
  };

  // Deep analyzer for any backup structure (official, raw products array, flat settings+products, Portuguese keys, encrypted)
  const analyzeBackup = async (
    backupText: string,
    password?: string
  ): Promise<BackupAnalysisResult> => {
    let plain = backupText.trim();
    if (!plain) {
      return {
        isValid: false,
        productsCount: 0,
        ordersCount: 0,
        settingsCount: 0,
        notificationsCount: 0,
        hasProducts: false,
        hasSettings: false,
        hasOrders: false,
        hasNotifications: false,
        error: 'Nenhum conteúdo de backup fornecido.'
      };
    }

    let parsed: any;
    try {
      parsed = JSON.parse(plain);
    } catch {
      return {
        isValid: false,
        productsCount: 0,
        ordersCount: 0,
        settingsCount: 0,
        notificationsCount: 0,
        hasProducts: false,
        hasSettings: false,
        hasOrders: false,
        hasNotifications: false,
        error: 'Arquivo inválido. O conteúdo não é um JSON válido.'
      };
    }

    // Decrypt if it's an encrypted payload
    if (parsed && typeof parsed === 'object' && parsed.cipher && parsed.salt && parsed.iv) {
      if (!password || !password.trim()) {
        return {
          isValid: false,
          productsCount: 0,
          ordersCount: 0,
          settingsCount: 0,
          notificationsCount: 0,
          hasProducts: false,
          hasSettings: false,
          hasOrders: false,
          hasNotifications: false,
          error: 'Este backup está protegido por senha. Informe a senha de descriptografia.'
        };
      }
      try {
        plain = await decryptData(plain, password.trim());
        parsed = JSON.parse(plain);
      } catch {
        return {
          isValid: false,
          productsCount: 0,
          ordersCount: 0,
          settingsCount: 0,
          notificationsCount: 0,
          hasProducts: false,
          hasSettings: false,
          hasOrders: false,
          hasNotifications: false,
          error: 'Senha incorreta ou dados de backup corrompidos.'
        };
      }
    }

    // Unwrap container if wrapped in data, state, backup or payload
    let root = parsed;
    if (parsed && typeof parsed === 'object') {
      if (parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)) {
        root = parsed.data;
      } else if (parsed.state && typeof parsed.state === 'object') {
        root = parsed.state;
      } else if (parsed.backup && typeof parsed.backup === 'object') {
        root = parsed.backup;
      }
    }

    // 1. Detect products
    let rawProducts: any[] | null = null;
    if (Array.isArray(root)) {
      rawProducts = root;
    } else if (root && typeof root === 'object') {
      const candidate =
        root.products ||
        root.produtos ||
        root.catalog ||
        root.catalogo ||
        root.items ||
        root.itens ||
        root.data?.products ||
        root.data?.produtos;
      if (Array.isArray(candidate)) {
        rawProducts = candidate;
      }
    }

    const sanitizedProducts: Product[] = [];
    if (Array.isArray(rawProducts)) {
      rawProducts.forEach((p, idx) => {
        if (!p || typeof p !== 'object') return;
        const name = String(p.name || p.nome || p.title || `Produto ${idx + 1}`).trim();
        const salePrice = Number(p.salePrice ?? p.price ?? p.preco ?? p.precoVenda ?? 0);
        const promoPrice = p.promoPrice !== undefined ? Number(p.promoPrice) : undefined;
        const costPrice = Number(p.costPrice ?? p.custo ?? 0);
        const category = (p.category || p.categoria || 'Geral') as ProductCategory;

        let sizes = Array.isArray(p.sizes) ? p.sizes : Array.isArray(p.tamanhos) ? p.tamanhos : [];
        if (sizes.length === 0) {
          sizes = [{ size: 'Único' as ProductSize, quantity: 10 }];
        }

        let images = Array.isArray(p.images) ? p.images : Array.isArray(p.imagens) ? p.imagens : [];
        if (images.length === 0 && (p.image || p.imagem || p.imageUrl)) {
          images = [p.image || p.imagem || p.imageUrl];
        }
        if (images.length === 0) {
          images = ['/src/assets/images/generic_product_headphones_1791981742572.jpg'];
        }

        let colors = Array.isArray(p.colors) ? p.colors : Array.isArray(p.cores) ? p.cores : [];
        if (colors.length === 0) {
          colors = typeof p.colors === 'string' ? p.colors.split(',').map((c: string) => c.trim()) : ['Padrão'];
        }

        sanitizedProducts.push({
          id: String(p.id || `prod-${Date.now()}-${idx}`),
          name,
          category,
          salePrice: Number.isFinite(salePrice) ? salePrice : 0,
          costPrice: Number.isFinite(costPrice) ? costPrice : 0,
          promoPrice: Number.isFinite(promoPrice) ? promoPrice : undefined,
          isPromo: Boolean(p.isPromo || p.emPromocao || (promoPrice !== undefined && promoPrice < salePrice)),
          isFeatured: Boolean(p.isFeatured || p.destaque),
          fabric: String(p.fabric || p.tecido || p.material || 'Material Durável'),
          colors,
          images,
          description: String(p.description || p.descricao || ''),
          sizeSystem:
            p.sizeSystem ||
            (sizes.length === 1 && ['único', 'unico', 'u'].includes(String(sizes[0].size).toLowerCase())
              ? 'generic'
              : 'letter'),
          sizes,
          sku: p.sku ? String(p.sku) : undefined,
          createdAt: p.createdAt || new Date().toISOString()
        });
      });
    }

    // 2. Detect settings
    let detectedSettings: Partial<StoreSettings> | null = null;
    if (root && typeof root === 'object') {
      const candidateSettings =
        root.settings ||
        root.configuracoes ||
        root.config ||
        root.storeSettings ||
        root.data?.settings;

      if (candidateSettings && typeof candidateSettings === 'object' && !Array.isArray(candidateSettings)) {
        detectedSettings = { ...candidateSettings };
      } else {
        const knownKeys = [
          'storeName',
          'tagline',
          'whatsappNumber',
          'whatsappDisplay',
          'whatsappEnabled',
          'instagramUser',
          'instagramUrl',
          'instagramBio',
          'catalogSubtitle',
          'nicheDescription',
          'currencySymbol',
          'pixKey',
          'email',
          'landline',
          'address',
          'cityState',
          'googleMapsUrl',
          'openingHours',
          'bannerText',
          'bannerEnabled',
          'lowStockThreshold',
          'adminPin',
          'categories',
          'freeShippingMinimum'
        ];
        const hasAnyKnown = knownKeys.some((k) => k in root);
        if (hasAnyKnown) {
          detectedSettings = {};
          knownKeys.forEach((k) => {
            if (k in root) {
              (detectedSettings as any)[k] = root[k];
            }
          });
        }
      }
    }

    // 3. Detect orders
    let rawOrders: Order[] = [];
    if (root && typeof root === 'object') {
      const candidateOrders = root.orders || root.pedidos || root.data?.orders || root.data?.pedidos;
      if (Array.isArray(candidateOrders)) {
        rawOrders = candidateOrders;
      }
    }

    // 4. Detect notifications
    let rawNotifs: SiteNotification[] = [];
    if (root && typeof root === 'object') {
      const candidateNotifs =
        root.notifications ||
        root.comunicados ||
        root.mensagens ||
        root.notificacoes ||
        root.data?.notifications;
      if (Array.isArray(candidateNotifs)) {
        rawNotifs = candidateNotifs;
      }
    }

    const hasProducts = sanitizedProducts.length > 0;
    const hasSettings = Boolean(detectedSettings && Object.keys(detectedSettings).length > 0);
    const hasOrders = rawOrders.length > 0;
    const hasNotifications = rawNotifs.length > 0;
    const isValid = hasProducts || hasSettings || hasOrders || hasNotifications;

    return {
      isValid,
      storeName: detectedSettings?.storeName || root?.appName || root?.storeName || undefined,
      productsCount: sanitizedProducts.length,
      ordersCount: rawOrders.length,
      settingsCount: detectedSettings ? Object.keys(detectedSettings).length : 0,
      notificationsCount: rawNotifs.length,
      hasProducts,
      hasSettings,
      hasOrders,
      hasNotifications,
      products: sanitizedProducts,
      settings: detectedSettings || undefined,
      orders: rawOrders,
      notifications: rawNotifs,
      cart: Array.isArray(root?.cart) ? root.cart : undefined,
      label: root?.label || root?.appName,
      version: root?.version,
      exportedAt: root?.exportedAt || root?.dateFormatted,
      error: isValid ? undefined : 'Nenhuma entidade reconhecível encontrada no arquivo de backup.'
    };
  };

  // Restore complete backup from text (supporting auto-decryption, robust multi-key storage & immediate reload safety)
  const restoreCompleteBackup = async (
    backupText: string,
    password?: string
  ): Promise<{
    success: boolean;
    message: string;
    stats?: {
      settingsCount: number;
      notificationsCount: number;
      productsCount: number;
      ordersCount: number;
    };
  }> => {
    const analysis = await analyzeBackup(backupText, password);
    if (!analysis.isValid) {
      return {
        success: false,
        message: analysis.error || 'O arquivo não contém os dados esperados de backup.'
      };
    }

    let settingsCount = 0;
    let finalSettings = settings;
    if (analysis.settings && Object.keys(analysis.settings).length > 0) {
      finalSettings = {
        ...initialStoreSettings,
        ...settings,
        ...analysis.settings
      };
      saveToAllKeys(PERSISTENCE_KEYS.SETTINGS, JSON.stringify(finalSettings));
      setSettings(finalSettings);
      settingsCount = Object.keys(analysis.settings).length;
    }

    let productsCount = 0;
    let finalProducts = products;
    if (analysis.products && analysis.hasProducts) {
      finalProducts = analysis.products;
      saveToAllKeys(PERSISTENCE_KEYS.PRODUCTS, JSON.stringify(finalProducts));
      setProducts(finalProducts);
      productsCount = finalProducts.length;
    }

    let ordersCount = 0;
    let finalOrders = orders;
    if (analysis.orders && analysis.hasOrders) {
      finalOrders = analysis.orders;
      saveToAllKeys(PERSISTENCE_KEYS.ORDERS, JSON.stringify(finalOrders));
      setOrders(finalOrders);
      ordersCount = finalOrders.length;
    }

    let notificationsCount = 0;
    let finalNotifs = notifications;
    if (analysis.notifications && analysis.hasNotifications) {
      finalNotifs = analysis.notifications;
      saveToAllKeys(PERSISTENCE_KEYS.NOTIFICATIONS, JSON.stringify(finalNotifs));
      setNotifications(finalNotifs);
      notificationsCount = finalNotifs.length;
    }

    if (analysis.cart) {
      saveToAllKeys(PERSISTENCE_KEYS.CART, JSON.stringify(analysis.cart));
      setCart(analysis.cart);
    }

    // Save automatic safety snapshot in history
    const now = new Date();
    const timeFormatted = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dateFormatted = now.toLocaleDateString('pt-BR');
    const safetySnapshot: StoredBackupSnapshot = {
      id: `snap-restored-${now.getTime()}`,
      timestamp: now.getTime(),
      isoDate: now.toISOString(),
      dateFormatted,
      timeFormatted,
      label: `Restauração Concluída (${dateFormatted} ${timeFormatted})`,
      type: 'manual',
      productsCount: finalProducts.length,
      ordersCount: finalOrders.length,
      settingsCount: Object.keys(finalSettings).length,
      notificationsCount: finalNotifs.length,
      data: {
        version: '2.0',
        appName: finalSettings.storeName || 'Loja',
        exportedAt: now.toISOString(),
        settings: finalSettings,
        products: finalProducts,
        orders: finalOrders,
        notifications: finalNotifs,
        timeFormatted,
        dateFormatted
      }
    };

    setSnapshots((prev) => {
      const updated = [safetySnapshot, ...prev.filter((s) => s.id !== safetySnapshot.id)].slice(0, 30);
      saveToAllKeys(PERSISTENCE_KEYS.SNAPSHOTS, JSON.stringify(updated));
      return updated;
    });

    addNotification({
      title: '📦 Backup Completo Restaurado!',
      message: `Restauração concluída: ${productsCount} produtos, ${ordersCount} pedidos e ${settingsCount} configurações gravados com persistência garantida.`,
      type: 'info'
    });

    return {
      success: true,
      message: `Backup restaurado com sucesso! ${productsCount} produtos e configurações gravados com persistência garantida.`,
      stats: { settingsCount, notificationsCount, productsCount, ordersCount }
    };
  };

  // Create an hourly snapshot or on-demand snapshot with 1-click
  const createHourlySnapshot = async (
    customLabel?: string,
    type: 'hourly' | 'daily' | 'manual' = 'hourly'
  ): Promise<StoredBackupSnapshot> => {
    const now = new Date();
    const timeFormatted = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateFormatted = now.toLocaleDateString('pt-BR');
    const label = customLabel || (type === 'hourly' ? `Snapshot Horário - ${timeFormatted}` : `Ponto de Restauração - ${dateFormatted} ${timeFormatted}`);

    const completeBackup: CompleteStoreBackup = {
      version: '2.0',
      appName: settings.storeName || 'Counter',
      exportedAt: now.toISOString(),
      exportTimestamp: now.getTime(),
      timeFormatted,
      dateFormatted,
      originHost: typeof window !== 'undefined' ? window.location.host : 'localhost',
      settings,
      notifications,
      products,
      orders,
      cart,
      totalRecords: (products?.length || 0) + (orders?.length || 0) + (notifications?.length || 0) + Object.keys(settings || {}).length,
      backupType: type === 'hourly' ? 'hourly-snapshot' : type === 'daily' ? 'auto-daily' : 'manual',
      label
    };

    const rawJson = JSON.stringify(completeBackup);
    const checksum = await computeSha256(rawJson);
    completeBackup.checksum = checksum;

    const newSnapshot: StoredBackupSnapshot = {
      id: `snap-${now.getTime()}`,
      timestamp: now.getTime(),
      isoDate: now.toISOString(),
      dateFormatted,
      timeFormatted,
      label,
      type,
      productsCount: products.length,
      ordersCount: orders.length,
      settingsCount: Object.keys(settings).length,
      notificationsCount: notifications.length,
      data: completeBackup
    };

    setSnapshots((prev) => {
      const updated = [newSnapshot, ...prev.filter((s) => s.id !== newSnapshot.id)].slice(0, 30);
      try {
        localStorage.setItem(STORAGE_KEYS.SNAPSHOTS, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    addNotification({
      title: '⚡ Ponto de Restauração Criado!',
      message: `Snapshot salvo com sucesso às ${timeFormatted}. Contém ${products.length} produtos, ${orders.length} pedidos e configurações da loja.`,
      type: 'info'
    });

    return newSnapshot;
  };

  // Restore snapshot from local snapshot history with 1-click
  const restoreSnapshotById = async (snapshotId: string) => {
    const snap = snapshots.find((s) => s.id === snapshotId);
    if (!snap || !snap.data) {
      return { success: false, message: 'Ponto de restauração não encontrado no navegador.' };
    }
    const rawJson = JSON.stringify(snap.data);
    return await restoreCompleteBackup(rawJson);
  };

  // Delete snapshot from history
  const deleteSnapshotById = (snapshotId: string) => {
    setSnapshots((prev) => {
      const updated = prev.filter((s) => s.id !== snapshotId);
      try {
        localStorage.setItem(STORAGE_KEYS.SNAPSHOTS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Export any snapshot object as .json file download
  const exportSnapshotAsJson = (snapshotIdOrData: string | CompleteStoreBackup) => {
    let dataObj: CompleteStoreBackup | null = null;
    if (typeof snapshotIdOrData === 'string') {
      const found = snapshots.find((s) => s.id === snapshotIdOrData);
      if (found) dataObj = found.data;
    } else {
      dataObj = snapshotIdOrData;
    }

    if (!dataObj) return;

    const jsonStr = JSON.stringify(dataObj, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date(dataObj.exportTimestamp || Date.now());
    const dateFormatted = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`;
    a.href = url;
    a.download = `backup_counter_${dateFormatted}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Google Drive ready export
  const exportGoogleDriveBackup = async (password?: string): Promise<{ dataString: string; filename: string }> => {
    const res = await getCompleteBackupData(password);
    const d = new Date();
    const dateFormatted = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`;
    const filename = `backup_counter_googledrive_${dateFormatted}${res.isEncrypted ? '_enc' : ''}.json`;

    const blob = new Blob([res.dataString], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { dataString: res.dataString, filename };
  };

  // Sync backup to external cloud API or webhook
  const syncBackupToCloudApi = async (
    url: string,
    token?: string,
    password?: string
  ): Promise<{
    success: boolean;
    message: string;
    httpStatus?: number;
    timestamp?: string;
  }> => {
    try {
      const { dataString, checksum, isEncrypted, rawBackup } = await getCompleteBackupData(password);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Backup-Checksum': checksum,
        'X-Backup-Version': '2.0',
        'X-Backup-Encrypted': isEncrypted ? 'true' : 'false'
      };

      if (token && token.trim()) {
        headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token.trim()}`;
      }

      const payload = {
        source: settings.storeName,
        originHost: typeof window !== 'undefined' ? window.location.host : 'localhost',
        timestamp: new Date().toISOString(),
        encrypted: isEncrypted,
        checksum,
        backupPayload: isEncrypted ? dataString : rawBackup
      };

      const response = await fetch(url.trim(), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Servidor de backup retornou status HTTP ${response.status} (${response.statusText})`);
      }

      const now = new Date().toISOString();
      updateSettings({
        lastCloudSyncDate: now,
        backupWebhookUrl: url,
        backupWebhookToken: token
      });

      addNotification({
        title: '☁️ Sincronização em Nuvem Concluída',
        message: `Backup transmitido com sucesso para a API externa (${new Date().toLocaleTimeString('pt-BR')}).`,
        type: 'info'
      });

      return {
        success: true,
        message: `Backup transmitido com sucesso para a API externa! (HTTP ${response.status})`,
        httpStatus: response.status,
        timestamp: now
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Falha ao conectar com o serviço de API externa.'
      };
    }
  };

  return (
    <StoreContext.Provider
      value={{
        settings,
        updateSettings,
        products,
        addProduct,
        updateProduct,
        deleteProduct,
        bulkAdjustStock,
        setProductSizeStock,
        setAllSizesStock,
        bulkCategoryStockAdjustment,
        importProductsList,
        cart,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        cartCount,
        cartTotal,
        cartFeedback,
        dismissCartFeedback,
        orders,
        createOrderFromCart,
        updateOrderStatus,
        deleteOrder,
        latestNewOrder,
        dismissLatestOrder,
        unreadOrdersCount,
        notifications,
        unreadNotificationsCount,
        addNotification,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        deleteNotification,
        notificationPermission,
        requestBrowserPushPermission,
        disableBrowserPushAlerts,
        triggerTestOrderNotification,
        testNotificationCountdown,
        currentView,
        setCurrentView,
        isAdminAuthenticated,
        isFirebaseAdmin,
        firebaseUser,
        cloudSyncReady,
        isAdminPinModalOpen,
        setIsAdminPinModalOpen,
        requestAdminAccess,
        loginAdmin,
        loginAdminWithGoogle,
        syncLocalStateToCloud,
        logoutAdmin,
        isCartOpen,
        setIsCartOpen,
        selectedProduct,
        setSelectedProduct,
        selectedCategory,
        setSelectedCategory,
        searchQuery,
        setSearchQuery,
        lowStockProducts,
        outOfStockProducts,
        getCompleteBackupData,
        restoreCompleteBackup,
        syncBackupToCloudApi,
        importSettingsFromCsv,
        importNotificationsFromCsv,
        snapshots,
        createHourlySnapshot,
        restoreSnapshotById,
        deleteSnapshotById,
        exportSnapshotAsJson,
        exportGoogleDriveBackup,
        analyzeBackup
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
