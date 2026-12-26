import React, { useState, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { OrderCustomer } from '../types';
import {
  isWhatsAppConfigured,
  isPhysicalPickupConfigured,
  isPixKeyConfigured,
  cleanTextField,
  formatBrazilianPhone
} from '../utils/storeConfig';
import { BrandLogo } from './BrandLogo';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import confetti from 'canvas-confetti';
import {
  X,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Truck,
  Copy,
  Check,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  Store,
  MapPin,
  CheckCircle2,
  Package
} from 'lucide-react';

const CUSTOMER_STORAGE_KEY = 'counter_checkout_customer_v1';

type DrawerStep = 'bag' | 'checkout' | 'success';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    cartTotal,
    cartCount,
    removeFromCart,
    updateCartQuantity,
    createOrderFromCart,
    settings,
    products
  } = useStore();

  const hasPhysicalAddress = isPhysicalPickupConfigured(settings);
  const waConfigured = isWhatsAppConfigured(settings);
  const pixConfigured = isPixKeyConfigured(settings);
  const storeName = cleanTextField(settings.storeName) || 'Counter';

  const [step, setStep] = useState<DrawerStep>('bag');
  const [customer, setCustomer] = useState<OrderCustomer>(() => {
    try {
      const saved = sessionStorage.getItem(CUSTOMER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          name: parsed.name || '',
          phone: parsed.phone || '',
          deliveryMethod: parsed.deliveryMethod || (hasPhysicalAddress ? 'Retirar na Loja' : 'Correios'),
          address: parsed.address || '',
          paymentMethod: parsed.paymentMethod || 'Pix (5% OFF)',
          notes: ''
        };
      }
    } catch {}
    return {
      name: '',
      phone: '',
      deliveryMethod: hasPhysicalAddress ? 'Retirar na Loja' : 'Correios',
      address: '',
      paymentMethod: 'Pix (5% OFF)',
      notes: ''
    };
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrderData, setCreatedOrderData] = useState<{
    orderId: string;
    waUrl: string;
    waText: string;
    total: number;
    paymentMethod: string;
  } | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedPix, setCopiedPix] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; phone?: string; address?: string }>({});
  const [submitError, setSubmitError] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Persist customer info across drawer open/close in session
  useEffect(() => {
    try {
      sessionStorage.setItem(
        CUSTOMER_STORAGE_KEY,
        JSON.stringify({
          name: customer.name,
          phone: customer.phone,
          deliveryMethod: customer.deliveryMethod,
          address: customer.address,
          paymentMethod: customer.paymentMethod
        })
      );
    } catch {}
  }, [customer.name, customer.phone, customer.deliveryMethod, customer.address, customer.paymentMethod]);

  // Reset step cleanly when cart empties or drawer closes
  useEffect(() => {
    if (!isCartOpen) return;
    if (cart.length === 0 && step === 'checkout') {
      setStep('bag');
    }
  }, [cart.length, isCartOpen, step]);

  // Lock body scroll and close on Escape
  useEffect(() => {
    if (!isCartOpen) return;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseDrawer();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCartOpen]);

  const handleCloseDrawer = () => {
    setIsCartOpen(false);
    if (step === 'success') {
      setCreatedOrderData(null);
      setStep('bag');
    }
    setSubmitError('');
    setFieldErrors({});
  };

  if (!isCartOpen) return null;

  const isStorePickup =
    customer.deliveryMethod === 'Retirar na Loja' || customer.deliveryMethod === 'Retirada na Loja';
  const isPix = customer.paymentMethod.toLowerCase().includes('pix');
  const pixDiscount = isPix ? cartTotal * 0.05 : 0;
  const finalTotal = cartTotal - pixDiscount;
  const showFreeShippingBar = settings.freeShippingMinimum > 0 && cart.length > 0 && step !== 'success';
  const remainingForFreeShipping = Math.max(0, settings.freeShippingMinimum - cartTotal);
  const freeShippingProgress =
    settings.freeShippingMinimum > 0
      ? Math.min(100, (cartTotal / settings.freeShippingMinimum) * 100)
      : 0;

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { name?: string; phone?: string; address?: string } = {};

    if (!customer.name.trim()) {
      errors.name = 'Informe seu nome completo.';
    }
    if (customer.phone.replace(/\D/g, '').length < 10) {
      errors.phone = 'Informe um número com DDD válido.';
    }
    if (!isStorePickup && !customer.address?.trim()) {
      errors.address = 'Informe o endereço completo para envio.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitError('');
    setIsSubmitting(true);

    try {
      const { order, waUrl } = createOrderFromCart(customer);

      try {
        confetti({
          particleCount: 65,
          spread: 65,
          origin: { y: 0.65 }
        });
      } catch {}

      setCreatedOrderData({
        orderId: order.id,
        waUrl,
        waText: order.whatsappMessage,
        total: order.total,
        paymentMethod: order.customer.paymentMethod
      });
      setStep('success');
    } catch (err: any) {
      setSubmitError(err?.message || 'Não foi possível registrar o pedido. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = () => {
    if (!createdOrderData?.orderId) return;
    navigator.clipboard.writeText(`#${createdOrderData.orderId}`);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyText = () => {
    if (!createdOrderData?.waText) return;
    navigator.clipboard.writeText(createdOrderData.waText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2200);
  };

  const handleCopyPix = () => {
    const key = cleanTextField(settings.pixKey);
    if (!key) return;
    navigator.clipboard.writeText(key);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2200);
  };

  const pickupFullAddress = [cleanTextField(settings.address), cleanTextField(settings.cityState)]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
      onClick={handleCloseDrawer}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200/80 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {step === 'checkout' ? (
              <button
                type="button"
                onClick={() => setStep('bag')}
                aria-label="Voltar para a sacola"
                className="w-9 h-9 rounded-xl border border-neutral-200 hover:bg-neutral-100 text-neutral-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <BrandLogo
                alt={`Logo ${storeName}`}
                sizeClass="w-10 h-10"
                radiusClass="rounded-lg"
              />
            )}
            <div className="min-w-0">
              <h2 className="font-bold text-neutral-900 text-base leading-tight">
                {step === 'success'
                  ? 'Pedido Confirmado'
                  : step === 'checkout'
                  ? 'Finalizar Pedido'
                  : 'Sua Sacola'}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                {step === 'success'
                  ? `Registrado em ${storeName}`
                  : step === 'checkout'
                  ? `Passo 2 de 2 · ${cartCount} ${cartCount === 1 ? 'item' : 'itens'}`
                  : cart.length === 0
                  ? 'Nenhum item selecionado'
                  : `${cartCount} ${cartCount === 1 ? 'unidade' : 'unidades'} · Passo 1 de 2`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="Fechar sacola"
            className="w-9 h-9 text-neutral-500 hover:text-neutral-900 rounded-xl hover:bg-neutral-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Optional Free Shipping Meter (only when threshold > 0) */}
        {showFreeShippingBar && (
          <div className="px-5 py-3 bg-neutral-50 border-b border-neutral-200/70 text-xs shrink-0">
            <div className="flex items-center justify-between text-neutral-700 font-medium mb-1.5">
              <span className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-neutral-700 shrink-0" />
                {remainingForFreeShipping === 0 ? (
                  <span className="text-emerald-700 font-semibold">Frete grátis liberado</span>
                ) : (
                  <span className="tabular-nums">
                    Faltam <strong className="text-neutral-900">R$ {remainingForFreeShipping.toFixed(2).replace('.', ',')}</strong> para frete grátis
                  </span>
                )}
              </span>
              <span className="font-semibold text-neutral-900 tabular-nums">
                {Math.round(freeShippingProgress)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-neutral-900 rounded-full transition-all duration-300"
                style={{ width: `${freeShippingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Main Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 'success' && createdOrderData ? (
            /* STEP 3: Order Confirmed */
            <div className="py-4 space-y-5 text-center">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                <Check className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h3 className="text-lg font-bold text-neutral-900">
                  Pedido registrado com sucesso
                </h3>
                <p className="text-xs text-neutral-500 max-w-xs mx-auto leading-relaxed">
                  {createdOrderData.waUrl
                    ? `Envie o resumo abaixo no WhatsApp oficial da ${storeName} para confirmar a entrega.`
                    : `Guarde seu código de controle abaixo. Nossa equipe da ${storeName} já recebeu seu pedido.`}
                </p>
              </div>

              {/* Order Code Card */}
              <div className="p-4 bg-neutral-900 text-white rounded-2xl flex items-center justify-between text-left">
                <div>
                  <span className="text-[11px] text-neutral-400 block">Código do Pedido</span>
                  <span className="text-xl font-extrabold font-mono tracking-tight">
                    #{createdOrderData.orderId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="py-2 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer text-white"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-neutral-300" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>

              {/* Pix Key Box (shown only when customer chose Pix AND Pix key is configured) */}
              {createdOrderData.paymentMethod.toLowerCase().includes('pix') && pixConfigured && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-left flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-emerald-800 block">
                      Chave Pix da {storeName}
                    </span>
                    <span className="text-xs font-mono font-bold text-emerald-950 truncate block">
                      {cleanTextField(settings.pixKey)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPix}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    {copiedPix ? 'Copiada!' : 'Copiar Pix'}
                  </button>
                </div>
              )}

              {/* Message Preview */}
              <div className="text-left space-y-1.5">
                <span className="text-xs font-semibold text-neutral-600 block">
                  Resumo do pedido
                </span>
                <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-200 text-xs font-mono text-neutral-700 max-h-44 overflow-y-auto whitespace-pre-line leading-relaxed">
                  {createdOrderData.waText}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                {createdOrderData.waUrl && (
                  <a
                    href={createdOrderData.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                    <span>Enviar Pedido no WhatsApp</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleCopyText}
                  className="w-full py-3 px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {copiedText ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">Resumo copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-neutral-600" />
                      <span>Copiar resumo completo</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  className="py-2 text-xs text-neutral-500 hover:text-neutral-900 font-semibold cursor-pointer"
                >
                  Voltar ao catálogo
                </button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            /* Empty Cart */
            <div className="py-20 text-center space-y-4">
              <div className="w-14 h-14 bg-neutral-100 text-neutral-400 rounded-2xl flex items-center justify-center mx-auto">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base text-neutral-900">Sua sacola está vazia</h3>
                <p className="text-xs text-neutral-500 max-w-xs mx-auto leading-relaxed">
                  Adicione itens do catálogo para montar seu pedido com rapidez.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseDrawer}
                className="px-5 py-2.5 bg-neutral-900 text-white rounded-xl text-xs font-semibold hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Explorar catálogo
              </button>
            </div>
          ) : step === 'bag' ? (
            /* STEP 1: Bag Review */
            <div className="space-y-4 divide-y divide-neutral-100">
              {cart.map((item, idx) => {
                const unitPrice =
                  item.product.isPromo && item.product.promoPrice
                    ? item.product.promoPrice
                    : item.product.salePrice;
                const liveProd = products.find((p) => p.id === item.product.id) || item.product;
                const sizeObj = liveProd.sizes.find((s) => s.size === item.selectedSize);
                const availableStock = sizeObj ? sizeObj.quantity : 0;
                const isMaxReached = item.quantity >= availableStock;
                const imgKey = `${item.product.id}-${idx}`;
                const hasImg = Boolean(item.product.images[0] && !failedImages[imgKey]);
                const isUniqueSize = ['único', 'unico', 'u', 'tamanho único', 'tamanho unico'].includes(
                  item.selectedSize.trim().toLowerCase()
                );

                return (
                  <div
                    key={`${item.product.id}-${item.selectedSize}-${item.selectedColor}-${idx}`}
                    className="pt-4 first:pt-0 flex gap-3.5"
                  >
                    <div className="w-20 h-24 rounded-xl overflow-hidden bg-neutral-100 shrink-0 border border-neutral-200/70">
                      {hasImg ? (
                        <img
                          src={item.product.images[0]}
                          alt={item.product.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-300">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold text-neutral-900 line-clamp-1">
                            {item.product.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() =>
                              removeFromCart(item.product.id, item.selectedSize, item.selectedColor)
                            }
                            aria-label={`Remover ${item.product.name}`}
                            className="text-neutral-400 hover:text-rose-600 transition-colors p-1 -mt-1 -mr-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs text-neutral-500 mt-0.5">
                          {[
                            !isUniqueSize ? `Tam. ${item.selectedSize}` : null,
                            item.selectedColor
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-3">
                        <div className="flex items-center border border-neutral-200 rounded-lg overflow-hidden bg-neutral-50">
                          <button
                            type="button"
                            aria-label={`Diminuir quantidade de ${item.product.name}`}
                            onClick={() =>
                              updateCartQuantity(
                                item.product.id,
                                item.selectedSize,
                                item.selectedColor,
                                item.quantity - 1
                              )
                            }
                            className="w-8 h-8 flex items-center justify-center hover:bg-neutral-200 text-neutral-700 transition-colors cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-neutral-900 tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Aumentar quantidade de ${item.product.name}`}
                            onClick={() => {
                              if (!isMaxReached) {
                                updateCartQuantity(
                                  item.product.id,
                                  item.selectedSize,
                                  item.selectedColor,
                                  item.quantity + 1
                                );
                              }
                            }}
                            disabled={isMaxReached}
                            title={
                              isMaxReached
                                ? `Estoque máximo (${availableStock} un.)`
                                : 'Adicionar mais 1'
                            }
                            className="w-8 h-8 flex items-center justify-center hover:bg-neutral-200 text-neutral-700 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-right tabular-nums">
                          <span className="text-sm font-bold text-neutral-900 block">
                            R$ {(unitPrice * item.quantity).toFixed(2).replace('.', ',')}
                          </span>
                          {item.quantity > 1 && (
                            <span className="text-[11px] text-neutral-400 block">
                              R$ {unitPrice.toFixed(2).replace('.', ',')} cada
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* STEP 2: Checkout Details */
            <form id="cart-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {submitError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                  {submitError}
                </div>
              )}

              {/* Compact Order Summary Strip */}
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between text-xs">
                <span className="text-neutral-600 font-medium">
                  {cartCount} {cartCount === 1 ? 'item selecionado' : 'itens selecionados'}
                </span>
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="font-semibold text-neutral-900 hover:underline cursor-pointer"
                >
                  Editar itens
                </button>
              </div>

              {/* Customer Name & Phone */}
              <div className="space-y-3">
                <div>
                  <label htmlFor="checkout-name" className="text-xs font-semibold text-neutral-700 block mb-1">
                    Nome completo *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    placeholder="Seu nome"
                    value={customer.name}
                    onChange={(e) => {
                      setCustomer({ ...customer, name: e.target.value });
                      if (fieldErrors.name) setFieldErrors({ ...fieldErrors, name: undefined });
                    }}
                    className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white focus:outline-hidden focus:ring-2 focus:ring-neutral-900/15 focus:border-neutral-900 ${
                      fieldErrors.name ? 'border-rose-400' : 'border-neutral-300'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="checkout-phone" className="text-xs font-semibold text-neutral-700 block mb-1">
                    WhatsApp / Telefone com DDD *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    inputMode="numeric"
                    placeholder="(11) 99999-9999"
                    value={customer.phone}
                    onChange={(e) => {
                      setCustomer({ ...customer, phone: formatBrazilianPhone(e.target.value) });
                      if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: undefined });
                    }}
                    className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white focus:outline-hidden focus:ring-2 focus:ring-neutral-900/15 focus:border-neutral-900 tabular-nums ${
                      fieldErrors.phone ? 'border-rose-400' : 'border-neutral-300'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.phone}</p>
                  )}
                </div>
              </div>

              {/* Delivery Method */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-700 block">
                  Forma de entrega *
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    id="btn-delivery-retirar-loja"
                    onClick={() => setCustomer({ ...customer, deliveryMethod: 'Retirar na Loja' })}
                    className={`p-3 rounded-xl text-xs border transition-all text-left flex items-start gap-2.5 cursor-pointer ${
                      isStorePickup
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <Store className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="block font-bold leading-tight">Retirar na Loja</span>
                      <span className={`text-[11px] block mt-0.5 ${isStorePickup ? 'text-neutral-300' : 'text-neutral-500'}`}>
                        Grátis
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    id="btn-delivery-correios"
                    onClick={() => {
                      const nextPayment =
                        customer.paymentMethod === 'Débito' ? 'Pix (5% OFF)' : customer.paymentMethod;
                      setCustomer({
                        ...customer,
                        deliveryMethod: 'Correios',
                        paymentMethod: nextPayment
                      });
                    }}
                    className={`p-3 rounded-xl text-xs border transition-all text-left flex items-start gap-2.5 cursor-pointer ${
                      !isStorePickup
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <Truck className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="block font-bold leading-tight">Envio / Correios</span>
                      <span className={`text-[11px] block mt-0.5 ${!isStorePickup ? 'text-neutral-300' : 'text-neutral-500'}`}>
                        Todo o Brasil
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Address Info or Input */}
              {isStorePickup ? (
                hasPhysicalAddress && (
                  <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-xs text-neutral-600 flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-neutral-900 block">Ponto de retirada</span>
                      <p className="text-neutral-600 mt-0.5 leading-relaxed">{pickupFullAddress}</p>
                    </div>
                  </div>
                )
              ) : (
                <div>
                  <label htmlFor="checkout-address" className="text-xs font-semibold text-neutral-700 block mb-1">
                    Endereço completo de entrega *
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    placeholder="Rua, número, bairro, cidade/UF e CEP"
                    value={customer.address}
                    onChange={(e) => {
                      setCustomer({ ...customer, address: e.target.value });
                      if (fieldErrors.address) setFieldErrors({ ...fieldErrors, address: undefined });
                    }}
                    className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white focus:outline-hidden focus:ring-2 focus:ring-neutral-900/15 focus:border-neutral-900 ${
                      fieldErrors.address ? 'border-rose-400' : 'border-neutral-300'
                    }`}
                  />
                  {fieldErrors.address && (
                    <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.address}</p>
                  )}
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-700 block">
                  Forma de pagamento *
                </span>
                <div className={`grid ${isStorePickup ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
                  <button
                    type="button"
                    id="btn-pay-pix"
                    onClick={() => setCustomer({ ...customer, paymentMethod: 'Pix (5% OFF)' })}
                    className={`p-2.5 rounded-xl text-xs font-semibold border transition-colors text-center cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      isPix
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <span className="font-bold">Pix</span>
                    <span className={`text-[10px] font-semibold ${isPix ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      5% OFF
                    </span>
                  </button>

                  <button
                    type="button"
                    id="btn-pay-credito"
                    onClick={() =>
                      setCustomer({ ...customer, paymentMethod: 'Cartão de Crédito (Até 12x)' })
                    }
                    className={`p-2.5 rounded-xl text-xs font-semibold border transition-colors text-center cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      customer.paymentMethod.toLowerCase().includes('crédito') ||
                      customer.paymentMethod.toLowerCase().includes('credito')
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <span className="font-bold leading-tight">Crédito</span>
                    <span className="text-[10px] opacity-75">Até 12x</span>
                  </button>

                  {isStorePickup && (
                    <button
                      type="button"
                      id="btn-pay-debito"
                      onClick={() => setCustomer({ ...customer, paymentMethod: 'Débito' })}
                      className={`p-2.5 rounded-xl text-xs font-semibold border transition-colors text-center cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                        customer.paymentMethod.toLowerCase().includes('débito') ||
                        customer.paymentMethod.toLowerCase().includes('debito')
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                      }`}
                    >
                      <span className="font-bold">Débito</span>
                      <span className="text-[10px] opacity-75">Na retirada</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Notes */}
              <div>
                <label htmlFor="checkout-notes" className="text-xs font-semibold text-neutral-700 block mb-1">
                  Observações (opcional)
                </label>
                <textarea
                  id="checkout-notes"
                  rows={2}
                  placeholder="Alguma observação sobre entrega ou produto?"
                  value={customer.notes}
                  onChange={(e) => setCustomer({ ...customer, notes: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-neutral-900/15 focus:border-neutral-900 resize-none"
                />
              </div>
            </form>
          )}
        </div>

        {/* Sticky Footer Bar */}
        {cart.length > 0 && step !== 'success' && (
          <div className="p-5 border-t border-neutral-200 bg-neutral-50 space-y-3.5 shrink-0">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-semibold text-neutral-900">
                  R$ {cartTotal.toFixed(2).replace('.', ',')}
                </span>
              </div>

              {step === 'checkout' && pixDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Desconto Pix (5% OFF)</span>
                  <span>- R$ {pixDiscount.toFixed(2).replace('.', ',')}</span>
                </div>
              )}

              {step === 'bag' && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>No Pix (5% OFF)</span>
                  <span>R$ {(cartTotal * 0.95).toFixed(2).replace('.', ',')}</span>
                </div>
              )}

              <div className="flex justify-between text-neutral-900 text-base font-extrabold pt-2 border-t border-neutral-200">
                <span>{step === 'checkout' ? 'Total a pagar' : 'Subtotal'}</span>
                <span>
                  R$ {(step === 'checkout' ? finalTotal : cartTotal).toFixed(2).replace('.', ',')}
                </span>
              </div>
            </div>

            {step === 'bag' ? (
              <div className="space-y-2">
                <button
                  type="button"
                  id="btn-cart-proceed-checkout"
                  onClick={() => setStep('checkout')}
                  className="w-full h-12 px-5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <span>Continuar para finalização</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  className="w-full py-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer"
                >
                  Continuar comprando
                </button>
              </div>
            ) : (
              <button
                type="submit"
                form="cart-checkout-form"
                disabled={isSubmitting}
                id={waConfigured ? 'btn-cart-checkout-wa' : 'btn-cart-checkout-direct'}
                className={`w-full h-12 px-5 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 ${
                  waConfigured
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-neutral-900 hover:bg-neutral-800'
                }`}
              >
                {waConfigured ? (
                  <>
                    <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
                    <span>Finalizar pedido pelo WhatsApp</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Confirmar pedido</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
