import React, { useState, useEffect, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { StoreSettings, DEFAULT_CATEGORIES, InstagramPost } from '../../types';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { DiscordIcon } from '../icons/DiscordIcon';
import { testDiscordWebhook } from '../../utils/discordIntegration';
import {
  isWhatsAppConfigured,
  isInstagramConfigured,
  isInstagramGalleryConfigured,
  isDiscordConfigured,
  isEmailConfigured,
  isLandlineConfigured,
  isAddressConfigured,
  isBannerConfigured,
  formatBrazilianPhone
} from '../../utils/storeConfig';
import { compressImageFileToDataUrl } from '../../firebase';
import {
  Save,
  CheckCircle2,
  Instagram,
  MapPin,
  Bell,
  AlertTriangle,
  Plus,
  Trash2,
  Send,
  Layers,
  Radio,
  ExternalLink,
  Store,
  Image as ImageIcon,
  Upload,
  RotateCcw
} from 'lucide-react';

interface AdminSettingsProps {
  onNavigateToTab?: (tab: string) => void;
}

export const AdminSettings: React.FC<AdminSettingsProps> = ({ onNavigateToTab }) => {
  const { settings, updateSettings, addNotification, products } = useStore();
  const [formData, setFormData] = useState<StoreSettings>({
    ...settings,
    instagramPosts: settings.instagramPosts || []
  });
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [testingDiscord, setTestingDiscord] = useState(false);
  const [discordTestFeedback, setDiscordTestFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  // New Instagram post draft state
  const [newPostImageUrl, setNewPostImageUrl] = useState('');
  const [newPostCaption, setNewPostCaption] = useState('');
  const [newPostProductId, setNewPostProductId] = useState('');

  // Sync form state when store settings change externally
  useEffect(() => {
    setFormData({
      ...settings,
      instagramPosts: settings.instagramPosts || []
    });
  }, [settings]);

  const isDirty = useMemo(() => {
    return (
      JSON.stringify({ ...formData, instagramPosts: formData.instagramPosts || [] }) !==
      JSON.stringify({ ...settings, instagramPosts: settings.instagramPosts || [] })
    );
  }, [formData, settings]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    updateSettings(formData);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 3500);
  };

  const handleDiscard = () => {
    setFormData({
      ...settings,
      instagramPosts: settings.instagramPosts || []
    });
  };

  const handleAddCategory = () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    const currentCats = formData.categories || DEFAULT_CATEGORIES;
    if (currentCats.includes(trimmed)) return;

    const updated = [...currentCats, trimmed];
    setFormData({ ...formData, categories: updated });
    setNewCategoryInput('');
  };

  const handleRemoveCategory = (catToRemove: string) => {
    const currentCats = formData.categories || DEFAULT_CATEGORIES;
    if (currentCats.length <= 1) return;
    const updated = currentCats.filter((c) => c !== catToRemove);
    setFormData({ ...formData, categories: updated });
  };

  const handleAddInstagramPost = () => {
    const url = newPostImageUrl.trim();
    if (!url) return;
    const newPost: InstagramPost = {
      id: `ig-${Date.now()}`,
      imageUrl: url,
      caption: newPostCaption.trim(),
      productId: newPostProductId || undefined
    };
    const currentPosts = formData.instagramPosts || [];
    setFormData({
      ...formData,
      instagramPosts: [...currentPosts, newPost]
    });
    setNewPostImageUrl('');
    setNewPostCaption('');
    setNewPostProductId('');
  };

  const handleRemoveInstagramPost = (id: string) => {
    const currentPosts = formData.instagramPosts || [];
    setFormData({
      ...formData,
      instagramPosts: currentPosts.filter((p) => p.id !== id)
    });
  };

  const handleUploadInstagramImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, 720, 0.76);
      setNewPostImageUrl(compressed);
    } catch (err) {
      console.warn('Falha ao comprimir imagem da galeria:', err);
    }
    e.target.value = '';
  };

  const handleTestDiscord = async () => {
    if (!formData.discordWebhookUrl) return;
    setTestingDiscord(true);
    setDiscordTestFeedback(null);

    const res = await testDiscordWebhook(formData.discordWebhookUrl, formData.storeName);
    setTestingDiscord(false);
    setDiscordTestFeedback(res);

    if (res.success) {
      addNotification({
        title: 'Webhook do Discord Testado',
        message: 'A mensagem de verificação foi enviada ao servidor com sucesso.',
        type: 'info'
      });
    }
  };

  const currentCategories = formData.categories || DEFAULT_CATEGORIES;
  const waVisible = isWhatsAppConfigured(formData);
  const instaVisible = isInstagramConfigured(formData);
  const instaGalleryVisible = isInstagramGalleryConfigured(formData);
  const discordVisible = isDiscordConfigured(formData);
  const contactsVisible = isEmailConfigured(formData) || isLandlineConfigured(formData);
  const addressVisible = isAddressConfigured(formData);

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-150">
      {savedFeedback && (
        <div
          role="status"
          className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Configurações salvas. A loja, os canais de contato e o rodapé já foram atualizados.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Identidade & Marca da Loja */}
        <section className="bg-white p-6 rounded-2xl border border-neutral-200/80 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
            <Store className="w-5 h-5 text-neutral-900" />
            <div>
              <h2 className="font-sans font-bold text-neutral-900 text-base">
                Identidade da Loja
              </h2>
              <p className="text-xs text-neutral-500">
                Nome, descrição e texto de boas-vindas exibidos na página inicial e no rodapé.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label htmlFor="setting-store-name" className="font-semibold text-neutral-700 block mb-1">
                Nome da Loja *
              </label>
              <input
                id="setting-store-name"
                type="text"
                required
                value={formData.storeName}
                onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
                placeholder="Ex: Counter"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs focus:outline-hidden focus:ring-2 focus:ring-neutral-900/10 focus:border-neutral-900"
              />
            </div>

            <div>
              <label htmlFor="setting-tagline" className="font-semibold text-neutral-700 block mb-1">
                Slogan / Subtítulo Curto
              </label>
              <input
                id="setting-tagline"
                type="text"
                value={formData.tagline}
                onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                placeholder="Ex: Catálogo Oficial"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs focus:outline-hidden focus:ring-2 focus:ring-neutral-900/10 focus:border-neutral-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="setting-niche" className="font-semibold text-neutral-700 block mb-1">
                Segmento / Título Superior
              </label>
              <input
                id="setting-niche"
                type="text"
                value={formData.nicheDescription || ''}
                onChange={(e) => setFormData({ ...formData, nicheDescription: e.target.value })}
                placeholder="Ex: Loja Oficial"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs focus:outline-hidden focus:ring-2 focus:ring-neutral-900/10 focus:border-neutral-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="setting-subtitle" className="font-semibold text-neutral-700 block mb-1">
                Texto de Boas-Vindas do Catálogo
              </label>
              <textarea
                id="setting-subtitle"
                rows={2}
                value={formData.catalogSubtitle ?? ''}
                onChange={(e) => setFormData({ ...formData, catalogSubtitle: e.target.value })}
                placeholder="Explore os produtos disponíveis, confira variações em tempo real e monte seu pedido com praticidade."
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs resize-y focus:outline-hidden focus:ring-2 focus:ring-neutral-900/10 focus:border-neutral-900"
              />
            </div>
          </div>
        </section>

        {/* 2. Canais Digitais (WhatsApp, Instagram & Galeria, Discord) */}
        <section className="bg-white p-6 rounded-2xl border border-neutral-200/80 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
            <Radio className="w-5 h-5 text-neutral-900" />
            <div>
              <h2 className="font-sans font-bold text-neutral-900 text-base">
                Canais Digitais & Redes
              </h2>
              <p className="text-xs text-neutral-500">
                Cada canal só aparece na loja, no rodapé e no botão &ldquo;Fale Conosco&rdquo; depois de ativado e preenchido abaixo.
              </p>
            </div>
          </div>

          {/* MÓDULO 1: WhatsApp */}
          <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-neutral-900 text-sm">WhatsApp</h3>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      · {waVisible ? 'Visível na loja' : 'Oculto até configurar'}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Habilita botões de compra e atendimento direto via wa.me.
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  id="toggle-whatsapp"
                  type="checkbox"
                  checked={Boolean(formData.whatsappEnabled)}
                  onChange={(e) =>
                    setFormData({ ...formData, whatsappEnabled: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
              </label>
            </div>

            {formData.whatsappEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 text-xs border-t border-neutral-200/80">
                <div>
                  <label htmlFor="setting-wa-number" className="font-semibold text-neutral-700 block mb-1">
                    Número WhatsApp (DDD + número)
                  </label>
                  <input
                    id="setting-wa-number"
                    type="text"
                    value={formData.whatsappNumber}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const digits = raw.replace(/\D/g, '');
                      const formattedDisplay =
                        digits.length >= 10
                          ? formatBrazilianPhone(
                              digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits
                            )
                          : formData.whatsappDisplay;
                      setFormData({
                        ...formData,
                        whatsappNumber: raw,
                        whatsappDisplay: formattedDisplay
                      });
                    }}
                    placeholder="Ex: 11998887766"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-mono text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="setting-wa-display" className="font-semibold text-neutral-700 block mb-1">
                    Exibição no Rodapé
                  </label>
                  <input
                    id="setting-wa-display"
                    type="text"
                    value={formData.whatsappDisplay}
                    onChange={(e) => setFormData({ ...formData, whatsappDisplay: e.target.value })}
                    placeholder="Ex: (11) 99888-7766"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* MÓDULO 2: Instagram + Galeria */}
          <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center shrink-0">
                  <Instagram className="w-4 h-4 text-pink-600" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-neutral-900 text-sm">Instagram & Galeria</h3>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      ·{' '}
                      {instaVisible
                        ? instaGalleryVisible
                          ? `Perfil e galeria ativos (${(formData.instagramPosts || []).length} foto(s))`
                          : 'Perfil ativo (galeria oculta sem fotos)'
                        : 'Oculto até configurar'}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Configure seu perfil oficial e adicione as fotos reais que deseja exibir na galeria.
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  id="toggle-instagram"
                  type="checkbox"
                  checked={Boolean(formData.instagramEnabled)}
                  onChange={(e) =>
                    setFormData({ ...formData, instagramEnabled: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-neutral-900" />
              </label>
            </div>

            {formData.instagramEnabled && (
              <div className="space-y-4 pt-3 text-xs border-t border-neutral-200/80">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="setting-ig-user" className="font-semibold text-neutral-700 block mb-1">
                      Usuário do Instagram (@)
                    </label>
                    <input
                      id="setting-ig-user"
                      type="text"
                      value={formData.instagramUser}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/^@+/, '');
                        setFormData({
                          ...formData,
                          instagramUser: cleaned,
                          instagramUrl: cleaned ? `https://instagram.com/${cleaned}` : ''
                        });
                      }}
                      placeholder="Ex: counter.oficial"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-ig-url" className="font-semibold text-neutral-700 block mb-1">
                      Link do Perfil
                    </label>
                    <input
                      id="setting-ig-url"
                      type="url"
                      value={formData.instagramUrl}
                      onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                      placeholder="https://instagram.com/counter.oficial"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-ig-followers" className="font-semibold text-neutral-700 block mb-1">
                      Seguidores (opcional)
                    </label>
                    <input
                      id="setting-ig-followers"
                      type="text"
                      value={formData.instagramFollowers}
                      onChange={(e) =>
                        setFormData({ ...formData, instagramFollowers: e.target.value })
                      }
                      placeholder="Ex: 12,4k"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-ig-posts-count" className="font-semibold text-neutral-700 block mb-1">
                      Total de Publicações (opcional)
                    </label>
                    <input
                      id="setting-ig-posts-count"
                      type="number"
                      min="0"
                      value={formData.instagramPostsCount || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          instagramPostsCount: parseInt(e.target.value, 10) || 0
                        })
                      }
                      placeholder="Ex: 84"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="setting-ig-bio" className="font-semibold text-neutral-700 block mb-1">
                      Bio do Instagram (opcional)
                    </label>
                    <textarea
                      id="setting-ig-bio"
                      rows={2}
                      value={formData.instagramBio}
                      onChange={(e) => setFormData({ ...formData, instagramBio: e.target.value })}
                      placeholder="Descreva sua marca ou destaque envios e atendimento."
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs resize-y"
                    />
                  </div>
                </div>

                {/* Instagram Gallery Manager */}
                <div className="p-4 rounded-xl bg-white border border-neutral-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-neutral-700" />
                      <span className="font-bold text-neutral-900">
                        Fotos da Galeria ({(formData.instagramPosts || []).length})
                      </span>
                    </div>
                    <span className="text-[11px] text-neutral-500">
                      Exibida na loja apenas quando houver fotos abaixo
                    </span>
                  </div>

                  {/* Existing Gallery Posts */}
                  {(formData.instagramPosts || []).length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(formData.instagramPosts || []).map((post) => (
                        <div
                          key={post.id}
                          className="relative group rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 aspect-square"
                        >
                          <img
                            src={post.imageUrl}
                            alt={post.caption || 'Foto da galeria'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                            <p className="text-[10px] text-white line-clamp-1">
                              {post.caption || 'Sem legenda'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveInstagramPost(post.id)}
                            aria-label="Remover foto da galeria"
                            className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-neutral-900/85 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add New Post Form */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                    <div className="sm:col-span-5 flex gap-1.5">
                      <input
                        id="input-ig-post-url"
                        type="text"
                        value={newPostImageUrl}
                        onChange={(e) => setNewPostImageUrl(e.target.value)}
                        placeholder="URL da foto (https://...)"
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-neutral-300 bg-neutral-50 text-xs font-mono"
                      />
                      <label
                        title="Enviar foto do dispositivo"
                        className="px-2.5 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-700 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadInstagramImage}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <input
                      id="input-ig-post-caption"
                      type="text"
                      value={newPostCaption}
                      onChange={(e) => setNewPostCaption(e.target.value)}
                      placeholder="Legenda da publicação"
                      className="sm:col-span-4 px-3 py-2 rounded-xl border border-neutral-300 bg-neutral-50 text-xs"
                    />

                    <select
                      aria-label="Vincular produto (opcional)"
                      value={newPostProductId}
                      onChange={(e) => setNewPostProductId(e.target.value)}
                      className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-neutral-300 bg-neutral-50 text-xs text-neutral-700"
                    >
                      <option value="">Sem vínculo de produto</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      id="btn-add-ig-post"
                      onClick={handleAddInstagramPost}
                      disabled={!newPostImageUrl.trim()}
                      className="h-9 px-3.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar foto à galeria</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* MÓDULO 3: Discord */}
          <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                  <DiscordIcon className="w-4 h-4 text-[#5865F2]" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-neutral-900 text-sm">Discord</h3>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      · {discordVisible ? 'Visível na loja' : 'Oculto até configurar'}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Link da comunidade e webhook opcional para alertas automáticos de pedidos.
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  id="toggle-discord"
                  type="checkbox"
                  checked={Boolean(formData.discordEnabled)}
                  onChange={(e) =>
                    setFormData({ ...formData, discordEnabled: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600" />
              </label>
            </div>

            {formData.discordEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 text-xs border-t border-neutral-200/80">
                <div>
                  <label htmlFor="setting-discord-url" className="font-semibold text-neutral-700 block mb-1">
                    Link de Convite do Servidor
                  </label>
                  <input
                    id="setting-discord-url"
                    type="url"
                    value={formData.discordUrl}
                    onChange={(e) => setFormData({ ...formData, discordUrl: e.target.value })}
                    placeholder="https://discord.gg/seu-servidor"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-mono text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="setting-discord-name" className="font-semibold text-neutral-700 block mb-1">
                    Nome da Comunidade
                  </label>
                  <input
                    id="setting-discord-name"
                    type="text"
                    value={formData.discordServerName}
                    onChange={(e) =>
                      setFormData({ ...formData, discordServerName: e.target.value })
                    }
                    placeholder="Ex: Comunidade Counter"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs"
                  />
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <label htmlFor="setting-discord-webhook" className="font-semibold text-neutral-700 block">
                    URL do Webhook (Notificação de Novos Pedidos)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="setting-discord-webhook"
                      type="url"
                      value={formData.discordWebhookUrl || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, discordWebhookUrl: e.target.value })
                      }
                      placeholder="https://discord.com/api/webhooks/..."
                      className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 bg-white font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleTestDiscord}
                      disabled={testingDiscord || !formData.discordWebhookUrl}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{testingDiscord ? 'Testando...' : 'Testar'}</span>
                    </button>
                  </div>

                  {discordTestFeedback && (
                    <div
                      className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                        discordTestFeedback.success
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border border-rose-200'
                      }`}
                    >
                      {discordTestFeedback.success ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span>{discordTestFeedback.message}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 3. Contatos Diretos & Ponto de Atendimento */}
        <section className="bg-white p-6 rounded-2xl border border-neutral-200/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2.5">
              <MapPin className="w-5 h-5 text-neutral-900" />
              <div>
                <h2 className="font-sans font-bold text-neutral-900 text-base">
                  Contatos Diretos & Ponto de Atendimento
                </h2>
                <p className="text-xs text-neutral-500">
                  Deixe em branco os campos que não utilizar; o rodapé e o botão de contato se ajustam automaticamente.
                </p>
              </div>
            </div>
            <div className="text-[11px] font-semibold text-neutral-500">
              Contatos: {contactsVisible ? 'Visível' : 'Oculto'} · Localização:{' '}
              {addressVisible ? 'Visível' : 'Oculto'}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label htmlFor="setting-email" className="font-semibold text-neutral-700 block mb-1">
                E-mail de Atendimento
              </label>
              <input
                id="setting-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="Ex: contato@counter.com.br"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs"
              />
            </div>

            <div>
              <label htmlFor="setting-landline" className="font-semibold text-neutral-700 block mb-1">
                Telefone Fixo / Suporte
              </label>
              <input
                id="setting-landline"
                type="text"
                value={formData.landline}
                onChange={(e) => setFormData({ ...formData, landline: e.target.value })}
                placeholder="Ex: (11) 3333-4444"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs"
              />
            </div>

            <div>
              <label htmlFor="setting-address" className="font-semibold text-neutral-700 block mb-1">
                Endereço / Logradouro
              </label>
              <input
                id="setting-address"
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Ex: Av. Paulista, 1000 - Bela Vista"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs"
              />
            </div>

            <div>
              <label htmlFor="setting-city" className="font-semibold text-neutral-700 block mb-1">
                Cidade, Estado & CEP
              </label>
              <input
                id="setting-city"
                type="text"
                value={formData.cityState}
                onChange={(e) => setFormData({ ...formData, cityState: e.target.value })}
                placeholder="Ex: São Paulo - SP, CEP 01310-100"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs"
              />
            </div>

            <div>
              <label htmlFor="setting-hours" className="font-semibold text-neutral-700 block mb-1">
                Horário de Atendimento
              </label>
              <input
                id="setting-hours"
                type="text"
                value={formData.openingHours}
                onChange={(e) => setFormData({ ...formData, openingHours: e.target.value })}
                placeholder="Ex: Seg a Sex, 09h às 18h"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs"
              />
            </div>

            <div>
              <label htmlFor="setting-maps" className="font-semibold text-neutral-700 block mb-1">
                Link do Google Maps
              </label>
              <input
                id="setting-maps"
                type="url"
                value={formData.googleMapsUrl}
                onChange={(e) => setFormData({ ...formData, googleMapsUrl: e.target.value })}
                placeholder="https://maps.google.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white font-mono text-xs"
              />
            </div>
          </div>
        </section>

        {/* 4. Categorias do Catálogo */}
        <section className="bg-white p-6 rounded-2xl border border-neutral-200/80 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-neutral-900" />
              <div>
                <h2 className="font-sans font-bold text-neutral-900 text-base">
                  Categorias do Catálogo
                </h2>
                <p className="text-xs text-neutral-500">
                  Organize as seções exibidas no filtro da loja.
                </p>
              </div>
            </div>

            {onNavigateToTab && (
              <button
                type="button"
                onClick={() => onNavigateToTab('categories')}
                className="h-9 px-3.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <span>Gerenciar Categorias</span>
                <ExternalLink className="w-3.5 h-3.5 text-neutral-600" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {currentCategories.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 border border-neutral-200 text-xs font-semibold text-neutral-800"
              >
                <span>{cat}</span>
                {currentCategories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCategory(cat)}
                    className="text-neutral-400 hover:text-rose-600 transition-colors cursor-pointer"
                    aria-label={`Remover categoria ${cat}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
              placeholder="Adicionar nova categoria..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCategory();
                }
              }}
              className="flex-1 px-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-xs"
            />
            <button
              type="button"
              onClick={handleAddCategory}
              className="h-9 px-4 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar</span>
            </button>
          </div>
        </section>

        {/* 5. Regras Comerciais, Banner & Segurança */}
        <section className="bg-white p-6 rounded-2xl border border-neutral-200/80 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
            <Bell className="w-5 h-5 text-neutral-900" />
            <div>
              <h2 className="font-sans font-bold text-neutral-900 text-base">
                Regras Comerciais & Segurança
              </h2>
              <p className="text-xs text-neutral-500">
                Barra de avisos, frete grátis, chave Pix, alerta de estoque e PIN do painel.
              </p>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  id="toggle-top-banner"
                  type="checkbox"
                  checked={formData.bannerEnabled}
                  onChange={(e) =>
                    setFormData({ ...formData, bannerEnabled: e.target.checked })
                  }
                  className="rounded-sm text-neutral-900 focus:ring-neutral-900"
                />
                <span className="font-semibold text-neutral-800">
                  Exibir faixa de aviso no topo da loja
                </span>
              </label>

              <span
                className={`text-[11px] font-semibold ${
                  isBannerConfigured(formData) ? 'text-emerald-700' : 'text-neutral-400'
                }`}
              >
                {isBannerConfigured(formData)
                  ? 'Visível no topo da loja'
                  : 'Oculta até ativar e preencher o texto'}
              </span>
            </div>

            {formData.bannerEnabled && (
              <div>
                <label htmlFor="setting-banner-text" className="font-semibold text-neutral-700 block mb-1">
                  Texto da Faixa de Aviso Superior
                </label>
                <input
                  id="setting-banner-text"
                  type="text"
                  value={formData.bannerText}
                  onChange={(e) => setFormData({ ...formData, bannerText: e.target.value })}
                  placeholder="Ex: Envio rápido para itens físicos e entrega imediata para itens digitais"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-1">
              <div>
                <label htmlFor="setting-free-ship" className="font-semibold text-neutral-700 block mb-1">
                  Frete Grátis a partir de (R$)
                </label>
                <input
                  id="setting-free-ship"
                  type="number"
                  min="0"
                  value={formData.freeShippingMinimum}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      freeShippingMinimum: Math.max(0, parseFloat(e.target.value) || 0)
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-semibold tabular-nums"
                />
                <span className="text-[10px] text-neutral-400 mt-1 block">
                  Use 0 para ocultar a barra de frete grátis.
                </span>
              </div>

              <div>
                <label htmlFor="setting-pix-key" className="font-semibold text-neutral-700 block mb-1">
                  Chave Pix da Loja
                </label>
                <input
                  id="setting-pix-key"
                  type="text"
                  value={formData.pixKey}
                  onChange={(e) => setFormData({ ...formData, pixKey: e.target.value })}
                  placeholder="CPF, CNPJ, e-mail ou chave aleatória"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs"
                />
              </div>

              <div>
                <label htmlFor="setting-low-stock" className="font-semibold text-neutral-700 block mb-1">
                  Alerta de Estoque Baixo (un.)
                </label>
                <input
                  id="setting-low-stock"
                  type="number"
                  min="1"
                  value={formData.lowStockThreshold}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      lowStockThreshold: Math.max(1, parseInt(e.target.value, 10) || 3)
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="setting-admin-pin" className="font-semibold text-neutral-700 block mb-1">
                  PIN de Acesso Admin
                </label>
                <input
                  id="setting-admin-pin"
                  type="text"
                  value={formData.adminPin || '9000'}
                  onChange={(e) => setFormData({ ...formData, adminPin: e.target.value })}
                  placeholder="9000"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-mono text-xs"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Static Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            id="btn-save-settings"
            className="h-11 px-6 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4 text-emerald-400" />
            <span>Salvar Configurações</span>
          </button>
        </div>
      </form>

      {/* Sticky Unsaved Changes Bar */}
      {isDirty && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl bg-neutral-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-neutral-800 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-3 duration-150">
          <span className="text-xs font-medium text-neutral-200">
            Você tem alterações não salvas.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDiscard}
              className="h-9 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Descartar</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubmit()}
              className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Salvar agora</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
