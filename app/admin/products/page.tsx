'use client';

import React, { useState, useEffect, useTransition, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Package,
  Search,
  Filter,
  Plus,
  Trash2,
  Edit,
  Eye,
  EyeOff,
  ArrowUpDown,
  MoveUp,
  MoveDown,
  GripVertical,
  CheckCircle,
  XCircle,
  Upload,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Save,
  Check,
  AlertTriangle,
  Star,
  Palette,
  FileText,
  DollarSign,
  Layers,
  HelpCircle,
  Info,
  Tag,
  Percent,
  MessageSquare,
  ExternalLink,
  Link2,
  ChevronDown,
  Truck,
} from 'lucide-react';
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  reorderProducts,
  getCategories,
  Category,
  toggleProductHomepageShowcase,
  getHomepageProductIds,
  getProductReviews,
  deleteReview,
  ProductReview,
  getSavedColors,
  saveSavedColors,
  getShippingSettings,
  saveShippingSettings,
  ShippingSettings,
  DEFAULT_SHIPPING_SETTINGS,
} from '@/services/api';
import AdminRefreshButton from '@/components/admin/AdminRefreshButton';
import {
  Product,
  ColorVariant,
  ProductSpecItem,
  ProductFaqItem,
  getDefaultProductSpecifications,
  getDefaultProductTradeInfo,
  getDefaultProductFaqs,
  getEffectiveProductSpecifications,
  getEffectiveProductTradeInfo,
  getEffectiveProductFaqs,
} from '@/data/products';
import { SavedColor, DEFAULT_SAVED_COLORS, getColorHex, getColorStyle } from '@/data/colors';
import { uploadToStorage } from '@/lib/supabase';

const FALLBACK_CATEGORIES = [
  { slug: 'school-shoes', name: 'School Shoes' },
  { slug: 'sports-shoes', name: 'Sports & PT Shoes' },
  { slug: 'fabric-shoes', name: 'Canvas & Fabric Shoes' },
];

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(20);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('custom');
  const [loading, setLoading] = useState(true);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Product | null>(null);
  const [homeProductIds, setHomeProductIds] = useState<Set<string>>(new Set());
  const [toastNotification, setToastNotification] = useState<string | null>(null);

  // Global Shipping Rules Modal & State
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);
  const [isShippingModalOpen, setIsShippingModalOpen] = useState(false);
  const [savingGlobalShipping, setSavingGlobalShipping] = useState(false);

  // Modal Tab & Custom Size State
  const [activeModalTab, setActiveModalTab] = useState<'basic' | 'colors' | 'reviews' | 'content' | 'sizes'>('basic');
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [specsStatus, setSpecsStatus] = useState<'saved' | 'default'>('saved');
  const [tradeStatus, setTradeStatus] = useState<'saved' | 'default'>('saved');
  const [faqsStatus, setFaqsStatus] = useState<'saved' | 'default'>('saved');
  const [savingProduct, setSavingProduct] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Saved Colors Palette State
  const [savedColors, setSavedColors] = useState<SavedColor[]>(DEFAULT_SAVED_COLORS);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#111827');

  // Linked Hosted Product Picker State for Color Variants
  const [allHostedProducts, setAllHostedProducts] = useState<Product[]>([]);
  const [openProductPickerIdx, setOpenProductPickerIdx] = useState<number | null>(null);
  const [productPickerSearch, setProductPickerSearch] = useState('');

  // Form State
  const [formData, setFormData] = useState<any>({
    name: '',
    slug: '',
    brand: 'KOSKOOL',
    price: 499,
    originalPrice: 699,
    discountPercent: 28,
    gender: 'boys',
    schoolLevel: ['velcro'],
    productType: 'school-shoes',
    sizes: ['1', '2', '3', '4', '5'],
    sizePrices: {} as Record<string, number>,
    colours: ['Black'],
    primaryColour: 'Black',
    colorVariants: [],
    categoryOptions: ['BOYS', 'KIDS'],
    rating: 4.8,
    reviewCount: 100,
    additionalInfo: '',
    shippingInfo: '',
    specifications: [] as ProductSpecItem[],
    tradeInfo: [] as ProductSpecItem[],
    faqs: [] as ProductFaqItem[],
    shippingCharge: null as number | null,
    features: ['Specially engineered for school uniform daily compliance', 'Anti-slip durable rubber outsole'],
    images: [],
    description: '',
    material: 'High-Density Water-Resistant PU Upper + TPR Anti-Slip Sole',
    closureType: 'Velcro Hook-and-Loop',
    inStock: true,
    isPopular: false,
    isNewArrival: false,
    showOnHomepage: false,
  });

  // Product Reviews Management in Modal
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [loadingProductReviews, setLoadingProductReviews] = useState(false);
  const [deletingProductReviewId, setDeletingProductReviewId] = useState<string | null>(null);

  useEffect(() => {
    const currentId = editingProduct?.id || formData?.id || formData?.slug;
    const currentSlug = editingProduct?.slug || formData?.slug;
    const currentName = editingProduct?.name || formData?.name;
    if (isAddModalOpen && activeModalTab === 'reviews' && currentId) {
      setLoadingProductReviews(true);
      getProductReviews(currentId, currentSlug, currentName)
        .then((list) => setProductReviews(list))
        .catch(() => setProductReviews([]))
        .finally(() => setLoadingProductReviews(false));
    }
  }, [isAddModalOpen, activeModalTab, editingProduct, formData?.id, formData?.slug, formData?.name]);

  const handleDeleteSpecificReview = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this comment from this product?')) return;
    try {
      setDeletingProductReviewId(id);
      await deleteReview(id);
      setProductReviews((prev) => prev.filter((r) => r.id !== id));
      setFormData((prev: any) => ({
        ...prev,
        reviewCount: Math.max(0, (prev.reviewCount || 1) - 1),
      }));
      setToastNotification('Comment deleted successfully');
      setTimeout(() => setToastNotification(null), 3000);
    } catch (err) {
      alert('Failed to delete review');
    } finally {
      setDeletingProductReviewId(null);
    }
  };

  // Image Upload State
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Reorder State
  const [reorderedItems, setReorderedItems] = useState<Product[]>([]);
  const [isReorderingMode, setIsReorderingMode] = useState(false);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [orderSavedNotification, setOrderSavedNotification] = useState(false);

  // Load products
  const fetchProductsList = async () => {
    setLoading(true);
    try {
      const res = await getProducts({
        page,
        limit,
        search,
        category: categoryFilter,
        status: statusFilter,
        sortBy,
      });
      setProducts(res.products);
      setReorderedItems(res.products);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProductsList();
  }, [page, categoryFilter, statusFilter, sortBy]);

  // Debounced Search
  useEffect(() => {
    const handler = setTimeout(() => {
      setPage(1);
      fetchProductsList();
    }, 350);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    const loadCategories = () => {
      getCategories().then((cats) => {
        if (cats && cats.length > 0) setCategories(cats);
      });
    };
    loadCategories();

    window.addEventListener('koskool_categories_updated', loadCategories);
    return () => {
      window.removeEventListener('koskool_categories_updated', loadCategories);
    };
  }, []);

  // Load Global Shipping Settings
  useEffect(() => {
    const loadShipping = () => {
      getShippingSettings().then((s) => setShippingSettings(s)).catch(() => {});
    };
    loadShipping();
    window.addEventListener('koskool_shipping_settings_updated', loadShipping);
    return () => {
      window.removeEventListener('koskool_shipping_settings_updated', loadShipping);
    };
  }, []);

  const handleToggleGlobalShipping = async () => {
    const next = { ...shippingSettings, shippingEnabled: !shippingSettings.shippingEnabled };
    setShippingSettings(next);
    await saveShippingSettings(next);
    setToastNotification(
      next.shippingEnabled
        ? `Shipping charges turned ON (Default ₹${next.defaultShippingCharge} below ₹${next.freeShippingThreshold})`
        : 'Shipping charges turned OFF (All orders ship FREE)'
    );
    setTimeout(() => setToastNotification(null), 3500);
  };

  const handleSaveGlobalShippingModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGlobalShipping(true);
    try {
      const res = await saveShippingSettings(shippingSettings);
      setShippingSettings(res.data);
      setIsShippingModalOpen(false);
      setToastNotification('Default shipping settings saved & live across storefront!');
      setTimeout(() => setToastNotification(null), 3500);
    } finally {
      setSavingGlobalShipping(false);
    }
  };

  // Load Saved Colors Palette
  useEffect(() => {
    const loadColors = () => {
      getSavedColors().then((cols) => {
        if (cols && cols.length > 0) setSavedColors(cols);
      });
    };
    loadColors();

    window.addEventListener('koskool_saved_colors_updated', loadColors);
    window.addEventListener('koskool_data_updated', loadColors);
    return () => {
      window.removeEventListener('koskool_saved_colors_updated', loadColors);
      window.removeEventListener('koskool_data_updated', loadColors);
    };
  }, []);

  // Load all hosted products for the Color -> Product linker
  useEffect(() => {
    getProducts({ limit: 500 })
      .then((res) => {
        if (res?.products) setAllHostedProducts(res.products);
      })
      .catch(() => {});
  }, [products]);

  // Load and listen for Homepage Showcase Product IDs
  useEffect(() => {
    const loadHomeIds = async () => {
      try {
        const ids = await getHomepageProductIds();
        setHomeProductIds(new Set(ids));
      } catch (e) {
        console.error(e);
      }
    };
    loadHomeIds();

    window.addEventListener('koskool_banner_showcase_updated', loadHomeIds);
    window.addEventListener('koskool_data_updated', loadHomeIds);
    window.addEventListener('storage', loadHomeIds);

    return () => {
      window.removeEventListener('koskool_banner_showcase_updated', loadHomeIds);
      window.removeEventListener('koskool_data_updated', loadHomeIds);
      window.removeEventListener('storage', loadHomeIds);
    };
  }, []);

  const handleToggleHomeShowcase = async (p: Product) => {
    const isCurrentlyOnHome = homeProductIds.has(p.id);
    const nextSet = new Set(homeProductIds);
    if (isCurrentlyOnHome) {
      nextSet.delete(p.id);
    } else {
      nextSet.add(p.id);
    }
    setHomeProductIds(nextSet);

    const res = await toggleProductHomepageShowcase(p.id);
    setToastNotification(
      res.isOnHomepage
        ? `"${p.name}" is now showing on Homepage Bottom Banner Showcase!`
        : `"${p.name}" removed from Homepage Bottom Banner Showcase.`
    );
    setTimeout(() => setToastNotification(null), 3500);
  };

  // Compute all available categories by combining Category Management data and fallbacks
  const availableCategories = useMemo(() => {
    const list: { slug: string; name: string }[] = [];
    const seen = new Set<string>();

    // 1. Dynamic categories from Category Management section
    categories.forEach((c) => {
      if (c.slug && !seen.has(c.slug)) {
        seen.add(c.slug);
        list.push({ slug: c.slug, name: c.name });
      }
    });

    // 2. Standard fallbacks if not already present
    FALLBACK_CATEGORIES.forEach((f) => {
      if (!seen.has(f.slug)) {
        seen.add(f.slug);
        list.push(f);
      }
    });

    // 3. If formData has a productType not in the list, keep it visible
    if (formData.productType && !seen.has(formData.productType)) {
      list.push({
        slug: formData.productType,
        name: formData.productType.replace(/-/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
      });
    }

    return list;
  }, [categories, formData.productType]);

  // Lookup map for category names
  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    FALLBACK_CATEGORIES.forEach((f) => {
      map[f.slug] = f.name;
    });
    categories.forEach((c) => {
      if (c.slug) map[c.slug] = c.name;
    });
    return map;
  }, [categories]);

  // Open Add Product Modal
  const handleOpenAdd = () => {
    setActiveModalTab('basic');
    setSaveError(null);
    setSpecsStatus('default');
    setTradeStatus('default');
    setFaqsStatus('default');
    const initialDraft = {
      name: '',
      slug: '',
      brand: 'KOSKOOL',
      price: 499,
      originalPrice: 699,
      discountPercent: 28,
      gender: 'boys' as const,
      schoolLevel: ['velcro'],
      productType: 'school-shoes',
      sizes: ['1', '2', '3', '4', '5'],
      sizePrices: {},
      colours: ['Black'],
      primaryColour: 'Black',
      colorVariants: [],
      categoryOptions: ['BOYS', 'KIDS'],
      rating: 4.8,
      reviewCount: 100,
      additionalInfo: '',
      shippingInfo: '',
      shippingCharge: null,
      features: ['Specially engineered for school uniform daily compliance', 'Anti-slip durable rubber outsole'],
      images: ['/images/products/school-shoes-black-dlx.jpg'],
      description: 'Specially engineered for school uniform daily compliance and playground stamina.',
      material: 'School Grade PU + Durable Non-Marking Rubber Outsole',
      closureType: 'Velcro Hook-and-Loop',
      inStock: true,
      isPopular: false,
      isNewArrival: false,
    };
    setFormData({
      ...initialDraft,
      specifications: getDefaultProductSpecifications(initialDraft),
      tradeInfo: getDefaultProductTradeInfo(),
      faqs: getDefaultProductFaqs(initialDraft),
    });
    setEditingProduct(null);
    setIsAddModalOpen(true);
  };

  // Open Edit Product Modal
  const handleOpenEdit = (p: Product) => {
    setActiveModalTab('basic');
    setSaveError(null);
    setEditingProduct(p);

    // Initial color variants from product or generated from colors
    let initialVariants: ColorVariant[] = [];
    if (p.colorVariants && p.colorVariants.length > 0) {
      initialVariants = p.colorVariants;
    } else if (p.colours && p.colours.length > 0) {
      initialVariants = p.colours.map((col, idx) => ({
        name: col,
        image: p.images[idx] || p.images[0] || '',
      }));
    } else if (p.primaryColour) {
      initialVariants = [{
        name: p.primaryColour,
        image: p.images[0] || '',
      }];
    }

    const calculatedDiscount = p.discountPercent ?? (p.originalPrice && p.originalPrice > p.price
      ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
      : 0);

    const hasSavedSpecs = Array.isArray(p.specifications) && p.specifications.some((s) => s.label?.trim() || s.value?.trim());
    const hasSavedTrade = Array.isArray(p.tradeInfo) && p.tradeInfo.some((t) => t.label?.trim() || t.value?.trim());
    const hasSavedFaqs = Array.isArray(p.faqs) && p.faqs.some((f) => f.question?.trim() && f.answer?.trim());
    setSpecsStatus(hasSavedSpecs ? 'saved' : 'default');
    setTradeStatus(hasSavedTrade ? 'saved' : 'default');
    setFaqsStatus(hasSavedFaqs ? 'saved' : 'default');

    setFormData({
      name: p.name || '',
      slug: p.slug || '',
      brand: p.brand || 'KOSKOOL',
      price: p.price,
      originalPrice: p.originalPrice || p.price,
      discountPercent: calculatedDiscount,
      gender: p.gender || 'boys',
      schoolLevel: p.schoolLevel || [],
      productType: p.productType || 'school-shoes',
      sizes: p.sizes || [],
      sizePrices: p.sizePrices ? { ...p.sizePrices } : {},
      colours: p.colours && p.colours.length > 0 ? p.colours : [p.primaryColour || 'Black'],
      primaryColour: p.primaryColour || 'Black',
      colorVariants: initialVariants,
      categoryOptions: p.categoryOptions || [],
      rating: p.rating ?? 4.8,
      reviewCount: p.reviewCount ?? 100,
      additionalInfo: p.additionalInfo || '',
      shippingInfo: p.shippingInfo || '',
      specifications: getEffectiveProductSpecifications(p),
      tradeInfo: getEffectiveProductTradeInfo(p),
      faqs: getEffectiveProductFaqs(p),
      shippingCharge:
        p.shippingCharge !== undefined && p.shippingCharge !== null && Number.isFinite(Number(p.shippingCharge))
          ? Number(p.shippingCharge)
          : null,
      features: p.features || [],
      images: p.images && p.images.length > 0 ? p.images : [],
      description: p.description || '',
      material: p.material || '',
      closureType: p.closureType || 'Lace-Up',
      inStock: p.inStock !== false,
      isPopular: p.isPopular ?? false,
      isNewArrival: p.isNewArrival ?? false,
      showOnHomepage: homeProductIds.has(p.id) || !!p.showOnHomepage,
    });
    setIsAddModalOpen(true);
  };

  // Color Variants Helpers
  const handleAddColorVariant = () => {
    setFormData((prev: any) => ({
      ...prev,
      colorVariants: [
        ...(prev.colorVariants || []),
        { name: '', hex: '#111827', image: prev.images?.[0] || '' },
      ],
    }));
  };

  const handleUpdateColorVariant = (index: number, field: 'name' | 'image' | 'hex', value: string) => {
    setFormData((prev: any) => {
      const nextVariants = [...(prev.colorVariants || [])];
      nextVariants[index] = { ...nextVariants[index], [field]: value };
      
      // If primaryColour is empty and this is the first variant, set primaryColour
      let primary = prev.primaryColour;
      if (field === 'name' && (!primary || primary === 'Black') && index === 0 && value.trim()) {
        primary = value.trim();
      }

      return { ...prev, colorVariants: nextVariants, primaryColour: primary };
    });
  };

  const handleRemoveColorVariant = (index: number) => {
    setFormData((prev: any) => {
      const removed = (prev.colorVariants || [])[index];
      const nextVariants = (prev.colorVariants || []).filter((_: any, idx: number) => idx !== index);
      const removedKey = removed?.name?.trim().toLowerCase();
      const nextColours = removedKey
        ? (prev.colours || []).filter((c: string) => c.trim().toLowerCase() !== removedKey)
        : prev.colours || [];
      return {
        ...prev,
        colorVariants: nextVariants,
        colours: nextColours,
      };
    });
  };

  const handleToggleProductColor = (color: SavedColor) => {
    const key = color.name.trim().toLowerCase();
    setFormData((prev: any) => {
      const currentColours: string[] = prev.colours || [];
      const currentVariants: ColorVariant[] = prev.colorVariants || [];
      const existsInColours = currentColours.some((c) => c.trim().toLowerCase() === key);
      const existsInVariants = currentVariants.some((v) => v.name.trim().toLowerCase() === key);

      if (existsInColours || existsInVariants) {
        const nextColours = currentColours.filter((c) => c.trim().toLowerCase() !== key);
        const nextVariants = currentVariants.filter((v) => v.name.trim().toLowerCase() !== key);
        let nextPrimary = prev.primaryColour;
        if (nextPrimary && nextPrimary.trim().toLowerCase() === key) {
          nextPrimary = nextColours[0] || nextVariants[0]?.name || '';
        }
        return {
          ...prev,
          colours: nextColours,
          colorVariants: nextVariants,
          primaryColour: nextPrimary,
        };
      }

      const nextColours = [...currentColours, color.name];
      const nextVariants = [
        ...currentVariants,
        {
          name: color.name,
          hex: color.hex,
          image: prev.images?.[0] || '',
        },
      ];
      const nextPrimary = !prev.primaryColour || currentColours.length === 0 ? color.name : prev.primaryColour;
      return {
        ...prev,
        colours: nextColours,
        colorVariants: nextVariants,
        primaryColour: nextPrimary,
      };
    });
  };

  const handleAddAndSaveNewColor = async () => {
    const trimmed = newColorName.trim();
    if (!trimmed) return;
    const newEntry: SavedColor = { name: trimmed, hex: newColorHex };
    const key = trimmed.toLowerCase();

    // Update global saved colors palette for all upcoming products
    const existingIdx = savedColors.findIndex((c) => c.name.trim().toLowerCase() === key);
    const nextSaved =
      existingIdx >= 0
        ? savedColors.map((c, idx) => (idx === existingIdx ? newEntry : c))
        : [...savedColors, newEntry];

    setSavedColors(nextSaved);
    await saveSavedColors(nextSaved);

    // Add to current product's colours & colorVariants
    setFormData((prev: any) => {
      const currentColours: string[] = prev.colours || [];
      const currentVariants: ColorVariant[] = prev.colorVariants || [];
      const hasColour = currentColours.some((c) => c.trim().toLowerCase() === key);
      const nextColours = hasColour ? currentColours : [...currentColours, trimmed];

      const varIdx = currentVariants.findIndex((v) => v.name.trim().toLowerCase() === key);
      const nextVariants =
        varIdx >= 0
          ? currentVariants.map((v, idx) => (idx === varIdx ? { ...v, name: trimmed, hex: newColorHex } : v))
          : [...currentVariants, { name: trimmed, hex: newColorHex, image: prev.images?.[0] || '' }];

      const nextPrimary = !prev.primaryColour || currentColours.length === 0 ? trimmed : prev.primaryColour;
      return {
        ...prev,
        colours: nextColours,
        colorVariants: nextVariants,
        primaryColour: nextPrimary,
      };
    });

    setNewColorName('');
    setToastNotification(`Color "${trimmed}" added to product & saved for upcoming products!`);
    setTimeout(() => setToastNotification(null), 3000);
  };

  const handleDeleteSavedColor = async (colorName: string) => {
    const key = colorName.trim().toLowerCase();
    const nextSaved = savedColors.filter((c) => c.name.trim().toLowerCase() !== key);
    setSavedColors(nextSaved);
    await saveSavedColors(nextSaved);
  };

  const handleLinkProductToVariant = (vIdx: number, targetProduct: Product | null) => {
    setFormData((prev: any) => {
      const nextVariants = [...(prev.colorVariants || [])];
      if (!nextVariants[vIdx]) return prev;
      if (targetProduct) {
        nextVariants[vIdx] = {
          ...nextVariants[vIdx],
          slug: targetProduct.slug,
          productId: targetProduct.id,
          productName: targetProduct.name,
          image: targetProduct.images?.[0] || nextVariants[vIdx].image || '',
        };
      } else {
        nextVariants[vIdx] = {
          ...nextVariants[vIdx],
          slug: undefined,
          productId: undefined,
          productName: undefined,
        };
      }
      return { ...prev, colorVariants: nextVariants };
    });
    setOpenProductPickerIdx(null);
    setProductPickerSearch('');
  };

  const handleSyncColoursFromVariants = () => {
    const variantNames = (formData.colorVariants || [])
      .map((v: ColorVariant) => v.name.trim())
      .filter(Boolean);
    if (variantNames.length > 0) {
      setFormData((prev: any) => ({
        ...prev,
        colours: Array.from(new Set(variantNames)),
        primaryColour: prev.primaryColour || variantNames[0],
      }));
    }
  };

  const handleAddCustomSize = () => {
    const trimmed = customSizeInput.trim().toUpperCase();
    if (!trimmed) return;
    setFormData((prev: any) => {
      const current = prev.sizes || [];
      if (!current.includes(trimmed)) {
        return { ...prev, sizes: [...current, trimmed] };
      }
      return prev;
    });
    setCustomSizeInput('');
  };

  const handleSizePriceChange = (size: string, rawValue: string) => {
    setFormData((prev: any) => {
      const nextPrices = { ...(prev.sizePrices || {}) };
      if (rawValue === '') {
        delete nextPrices[size];
      } else {
        const parsed = Number(rawValue);
        if (Number.isFinite(parsed) && parsed >= 0) {
          nextPrices[size] = parsed;
        }
      }
      return { ...prev, sizePrices: nextPrices };
    });
  };

  const handleFillAllSizePrices = () => {
    const base = Number(formData.price) || 0;
    if (base <= 0) return;
    setFormData((prev: any) => {
      const nextPrices = { ...(prev.sizePrices || {}) };
      (prev.sizes || []).forEach((sz: string) => {
        if (nextPrices[sz] === undefined || nextPrices[sz] === null || nextPrices[sz] === '') {
          nextPrices[sz] = base;
        }
      });
      return { ...prev, sizePrices: nextPrices };
    });
  };

  const handleClearAllSizePrices = () => {
    setFormData((prev: any) => ({ ...prev, sizePrices: {} }));
  };

  const insertFootwearTemplate = () => {
    const tpl = `Manufactured by: KOSKOOL Footwear. Sector 2, Bawana Industrial Area, Delhi - 110039, India
Commodity - Footwear
Number of Commodity - 2N (1 Pair)
Country of Origin - India
Customer Care: +91 8130458265 | Koskoolshoes@gmail.com
Please Note: The color of the original product may slightly vary due to photography lighting and your screen brightness.`;
    setFormData((prev: any) => ({ ...prev, additionalInfo: tpl }));
  };

  const insertShippingTemplate = () => {
    const tpl = `This item is eligible for our 7 day easy return policy. No questions asked.
Estimated time of delivery: 2 to 6 working days.
Free shipping on orders ₹500 and above. Flat ₹100 delivery fee on orders below ₹500. Cash on delivery available.`;
    setFormData((prev: any) => ({ ...prev, shippingInfo: tpl }));
  };

  const insertDefaultSpecsTemplate = () => {
    setFormData((prev: any) => ({
      ...prev,
      specifications: getDefaultProductSpecifications(prev),
    }));
  };

  const insertDefaultTradeTemplate = () => {
    setFormData((prev: any) => ({
      ...prev,
      tradeInfo: getDefaultProductTradeInfo(),
    }));
  };

  const insertDefaultFaqsTemplate = () => {
    setFormData((prev: any) => ({
      ...prev,
      faqs: getDefaultProductFaqs(prev),
    }));
  };

  const syncSpecRowValue = (
    specs: ProductSpecItem[] | undefined,
    labelName: string,
    previousVal: string,
    nextVal: string
  ): ProductSpecItem[] => {
    if (!Array.isArray(specs) || specs.length === 0) return specs || [];
    const targetLabel = labelName.trim().toLowerCase();
    const prevNormalized = (previousVal || '').trim().toLowerCase();
    return specs.map((row) => {
      if ((row.label || '').trim().toLowerCase() === targetLabel) {
        const curNormalized = (row.value || '').trim().toLowerCase();
        if (!curNormalized || curNormalized === prevNormalized) {
          return { ...row, value: nextVal };
        }
      }
      return row;
    });
  };

  // Automatically link connected colour products reciprocally (2-way / group sync)
  const syncReciprocalColorLinks = async (
    currentId: string,
    currentSlug: string,
    currentPayload: any
  ): Promise<number> => {
    const rawVariants: ColorVariant[] = currentPayload.colorVariants || [];
    const linkedTargets = rawVariants.filter((v) => v.slug && v.slug !== currentSlug);
    if (linkedTargets.length === 0) return 0;

    const savedHexMap = new Map<string, string>();
    savedColors.forEach((sc) => savedHexMap.set(sc.name.trim().toLowerCase(), sc.hex));

    const primaryName = (currentPayload.primaryColour || 'Default').trim();
    const primaryKey = primaryName.toLowerCase();

    // Build complete group of colour variants including the current product itself
    const groupVariants: ColorVariant[] = rawVariants.map((v) => {
      const isSelf = !v.slug && v.name.trim().toLowerCase() === primaryKey;
      return {
        ...v,
        slug: isSelf ? currentSlug : v.slug,
        productId: isSelf ? currentId : v.productId,
        productName: isSelf ? currentPayload.name : v.productName,
        hex: v.hex || savedHexMap.get(v.name.trim().toLowerCase()) || getColorHex(v.name),
        image: v.image || (isSelf ? currentPayload.images?.[0] || '' : ''),
      };
    });

    if (!groupVariants.some((v) => v.slug === currentSlug)) {
      groupVariants.unshift({
        name: primaryName,
        hex: savedHexMap.get(primaryKey) || getColorHex(primaryName),
        image: currentPayload.images?.[0] || '',
        slug: currentSlug,
        productId: currentId,
        productName: currentPayload.name,
      });
    }

    const seenTargetSlugs = new Set<string>();
    let syncedCount = 0;

    for (const targetVar of linkedTargets) {
      const targetSlug = targetVar.slug!;
      if (seenTargetSlugs.has(targetSlug)) continue;
      seenTargetSlugs.add(targetSlug);

      const targetProduct = allHostedProducts.find((p) => p.slug === targetSlug);
      if (!targetProduct || targetProduct.id === currentId) continue;

      const existingVariants: ColorVariant[] = [...(targetProduct.colorVariants || [])];
      const mergedVariants: ColorVariant[] = [...existingVariants];

      for (const gv of groupVariants) {
        if (!gv.name.trim()) continue;
        const gvKey = gv.name.trim().toLowerCase();
        const matchIdx = mergedVariants.findIndex(
          (ev) =>
            (gv.slug && ev.slug === gv.slug) ||
            ev.name.trim().toLowerCase() === gvKey
        );
        if (matchIdx >= 0) {
          mergedVariants[matchIdx] = {
            ...mergedVariants[matchIdx],
            ...gv,
            image: gv.image || mergedVariants[matchIdx].image || '',
          };
        } else {
          mergedVariants.push(gv);
        }
      }

      const mergedColours = Array.from(
        new Set([
          ...(targetProduct.colours || []),
          ...mergedVariants.map((v) => v.name.trim()).filter(Boolean),
        ])
      );

      await updateProduct(targetProduct.id, {
        colorVariants: mergedVariants,
        colours: mergedColours,
      });
      syncedCount++;
    }

    return syncedCount;
  };

  // Handle Form Submit
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeSizes = new Set<string>(formData.sizes || []);
    const cleanedSizePrices: Record<string, number> = {};
    if (formData.sizePrices && typeof formData.sizePrices === 'object') {
      for (const [sz, val] of Object.entries(formData.sizePrices)) {
        const num = Number(val);
        if (activeSizes.has(sz) && Number.isFinite(num) && num > 0) {
          cleanedSizePrices[sz] = num;
        }
      }
    }
    const normalizedShippingCharge =
      formData.shippingCharge === null || formData.shippingCharge === undefined || formData.shippingCharge === ''
        ? null
        : Math.max(0, Number(formData.shippingCharge) || 0);
    const cleanedSpecifications = Array.isArray(formData.specifications)
      ? formData.specifications
          .map((s: any) => ({ label: String(s?.label || '').trim(), value: String(s?.value || '').trim() }))
          .filter((s: any) => s.label || s.value)
      : [];
    const cleanedTradeInfo = Array.isArray(formData.tradeInfo)
      ? formData.tradeInfo
          .map((t: any) => ({ label: String(t?.label || '').trim(), value: String(t?.value || '').trim() }))
          .filter((t: any) => t.label || t.value)
      : [];
    const cleanedFaqs = Array.isArray(formData.faqs)
      ? formData.faqs
          .map((f: any) => ({ question: String(f?.question || '').trim(), answer: String(f?.answer || '').trim() }))
          .filter((f: any) => f.question && f.answer)
      : [];
    const payload = {
      ...formData,
      sizePrices: cleanedSizePrices,
      shippingCharge: normalizedShippingCharge,
      specifications: cleanedSpecifications,
      tradeInfo: cleanedTradeInfo,
      faqs: cleanedFaqs,
    };

    let savedId = editingProduct?.id || '';
    let savedSlug = payload.slug || editingProduct?.slug || '';
    setSavingProduct(true);
    setSaveError(null);

    try {
      if (editingProduct) {
        const res = await updateProduct(editingProduct.id, payload);
        if (!res?.success) {
          setSaveError(res?.error || 'Failed to save product changes to Supabase.');
          return;
        }
        if (formData.showOnHomepage !== homeProductIds.has(editingProduct.id)) {
          await toggleProductHomepageShowcase(editingProduct.id);
        }
      } else {
        const res = await createProduct(payload);
        if (!res?.success) {
          setSaveError(res?.error || 'Failed to create product in Supabase.');
          return;
        }
        if (res.data?.id) savedId = res.data.id;
        if (res.data?.slug) savedSlug = res.data.slug;
        if (formData.showOnHomepage && res.data?.id) {
          await toggleProductHomepageShowcase(res.data.id);
        }
      }

      let synced = 0;
      if (savedId && savedSlug) {
        synced = await syncReciprocalColorLinks(savedId, savedSlug, payload);
      }

      setToastNotification(
        synced > 0
          ? `Saved to Supabase & auto-linked ${synced} connected colour product${synced > 1 ? 's' : ''}!`
          : 'Product changes saved to Supabase & synced with live webpage!'
      );
      setTimeout(() => setToastNotification(null), 3500);

      setIsAddModalOpen(false);
      fetchProductsList();
    } finally {
      setSavingProduct(false);
    }
  };

  // Handle Delete
  const handleConfirmDelete = async () => {
    if (deleteCandidate) {
      await deleteProduct(deleteCandidate.id);
      setDeleteCandidate(null);
      fetchProductsList();
    }
  };

  // Toggle Active/Inactive
  const handleToggleStatus = async (p: Product) => {
    const newStatus = !(p.inStock !== false);
    await updateProduct(p.id, { inStock: newStatus });
    fetchProductsList();
  };

  // Image Upload to Supabase Storage
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingImage(true);
    setUploadProgress(20);

    const uploadedUrls: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadProgress(Math.round(((i + 1) / files.length) * 80));
      const res = await uploadToStorage(file, 'product-images');
      if (res.url) {
        uploadedUrls.push(res.url);
      }
    }

    setUploadProgress(100);
    setFormData((prev: any) => ({
      ...prev,
      images: [...prev.images, ...uploadedUrls],
    }));

    setTimeout(() => {
      setUploadingImage(false);
      setUploadProgress(0);
    }, 500);
  };

  // Remove an image from form
  const handleRemoveImage = (indexToRemove: number) => {
    setFormData((prev: any) => ({
      ...prev,
      images: prev.images.filter((_: any, idx: number) => idx !== indexToRemove),
    }));
  };

  // Make Primary Thumbnail
  const handleSetPrimaryImage = (index: number) => {
    setFormData((prev: any) => {
      const img = prev.images[index];
      const rest = prev.images.filter((_: any, idx: number) => idx !== index);
      return { ...prev, images: [img, ...rest] };
    });
  };

  // Drag and drop / Move Reordering
  const handleMoveProduct = (index: number, direction: 'up' | 'down' | 'top' | 'bottom') => {
    const list = [...reorderedItems];
    const target = list[index];

    if (direction === 'up' && index > 0) {
      list[index] = list[index - 1];
      list[index - 1] = target;
    } else if (direction === 'down' && index < list.length - 1) {
      list[index] = list[index + 1];
      list[index + 1] = target;
    } else if (direction === 'top') {
      list.splice(index, 1);
      list.unshift(target);
    } else if (direction === 'bottom') {
      list.splice(index, 1);
      list.push(target);
    }

    setReorderedItems(list);
  };

  // Save New Custom Order directly to Supabase
  const handleSaveCustomOrder = async () => {
    setIsSavingOrder(true);
    const payload = reorderedItems.map((p, idx) => ({
      id: p.id,
      display_order: (page - 1) * limit + idx + 1,
    }));

    await reorderProducts(payload);
    setIsSavingOrder(false);
    setOrderSavedNotification(true);
    setTimeout(() => setOrderSavedNotification(false), 3000);
    fetchProductsList();
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastNotification && (
        <div className="fixed top-4 right-4 z-50 bg-navy-950 text-white px-5 py-3 rounded-2xl shadow-2xl border border-brand-500 flex items-center gap-2.5 animate-fadeIn">
          <Check className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold">{toastNotification}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-navy-950">Product Management</h1>
          <p className="text-xs text-gray-500">
            {total} total items • Paginated in batches of 20 with live store sync
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AdminRefreshButton className="py-2.5" />
          <button
            type="button"
            onClick={handleToggleGlobalShipping}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition border ${
              shippingSettings.shippingEnabled
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-300'
            }`}
            title="Click to quickly toggle store shipping ON or OFF"
          >
            <Truck className="w-4 h-4" />
            <span>
              {shippingSettings.shippingEnabled
                ? `Shipping ON (₹${shippingSettings.defaultShippingCharge}${shippingSettings.freeShippingThreshold > 0 ? ` < ₹${shippingSettings.freeShippingThreshold}` : ''})`
                : 'Shipping OFF (Free)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsShippingModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-gray-50 text-navy-950 border border-gray-200 transition"
          >
            <span>Edit Default Shipping</span>
          </button>

          <button
            onClick={() => setIsReorderingMode(!isReorderingMode)}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition border ${
              isReorderingMode
                ? 'bg-amber-500 text-white border-amber-600 shadow'
                : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
            }`}
          >
            <ArrowUpDown className="w-4 h-4" />
            <span>{isReorderingMode ? 'Exit Reordering' : 'Reorder Products'}</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 bg-brand-600 hover:bg-brand-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-brand-600/20 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Reordering Active Bar */}
      {isReorderingMode && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <ArrowUpDown className="w-4 h-4 text-amber-600" />
            <span>Drag-and-Drop &amp; Position Controls Active</span>
            <span className="text-[11px] font-normal text-amber-700">
              (Use Top/Up/Down/Bottom buttons to adjust display sequence and click Save)
            </span>
          </div>

          <button
            onClick={handleSaveCustomOrder}
            disabled={isSavingOrder}
            className="inline-flex items-center gap-1.5 bg-navy-950 hover:bg-navy-900 text-white px-4 py-2 rounded-xl text-xs font-bold shadow transition"
          >
            {isSavingOrder ? (
              <span>Saving Order...</span>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save New Ordering</span>
              </>
            )}
          </button>
        </div>
      )}

      {orderSavedNotification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2 animate-fadeIn">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>Product sequence successfully saved!</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
          />
        </div>

        {/* Filter Drops */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Category */}
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id || c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
            {FALLBACK_CATEGORIES.filter((f) => !categories.some((c) => c.slug === f.slug)).map((f) => (
              <option key={f.slug} value={f.slug}>
                {f.name}
              </option>
            ))}
          </select>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="home_bottom">On Home Bottom Showcase ({homeProductIds.size})</option>
            <option value="active">In Stock / Active</option>
            <option value="inactive">Out of Stock</option>
          </select>

          {/* Home Bottom Showcase Quick Filter */}
          <button
            onClick={() => {
              setStatusFilter(statusFilter === 'home_bottom' ? 'all' : 'home_bottom');
              setPage(1);
            }}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition border flex items-center gap-1.5 ${
              statusFilter === 'home_bottom'
                ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Home Bottom ({homeProductIds.size})</span>
          </button>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
          >
            <option value="custom">Custom Order</option>
            <option value="newest">Newest First</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="popularity">Popularity</option>
          </select>
        </div>
      </div>

      {/* Product Listing Table */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/80 text-gray-700 uppercase font-black text-[10px] tracking-wider border-b border-gray-200">
              <tr>
                <th className="py-3.5 px-4 text-center w-12">#</th>
                <th className="py-3.5 px-4 w-16">Image</th>
                <th className="py-3.5 px-4">Product Name &amp; Details</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Price</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Home Bottom</th>
                {isReorderingMode && <th className="py-3.5 px-4 text-center">Reorder Position</th>}
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-8 h-8 border-3 border-navy-950 border-t-brand-600 rounded-full animate-spin" />
                      <span>Loading products...</span>
                    </div>
                  </td>
                </tr>
              ) : (isReorderingMode ? reorderedItems : products).length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    No products found matching the criteria.
                  </td>
                </tr>
              ) : (
                (isReorderingMode ? reorderedItems : products)
                  .filter((p) => (statusFilter === 'home_bottom' ? homeProductIds.has(p.id) : true))
                  .map((p, idx) => (
                  <tr key={p.id} className="hover:bg-gray-50/70 transition">
                    {/* Index */}
                    <td className="py-3 px-4 text-center font-mono text-[11px] text-gray-400">
                      {(page - 1) * limit + idx + 1}
                    </td>

                    {/* Thumbnail with lazy loading */}
                    <td className="py-3 px-4">
                      <div className="w-12 h-12 rounded-xl bg-gray-50 relative overflow-hidden border border-gray-200 shrink-0">
                        <Image
                          src={p.images[0] || '/images/products/school-shoes-black-dlx.jpg'}
                          alt={p.name}
                          fill
                          loading="lazy"
                          className="object-contain p-1"
                        />
                      </div>
                    </td>

                    {/* Name & SKU */}
                    <td className="py-3 px-4 min-w-[200px]">
                      <span className="font-bold text-navy-950 block truncate max-w-sm">
                        {p.name}
                      </span>
                      <div className="flex items-center gap-2 text-[10px] text-gray-400">
                        <span className="font-mono">ID: {p.id}</span>
                        <span>•</span>
                        <span className="capitalize">{p.gender}</span>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="bg-brand-50 text-brand-800 border border-brand-200/60 px-2.5 py-1 rounded-lg text-[10px] font-bold">
                        {categoryNameMap[p.productType] || p.productType.replace(/-/g, ' ')}
                      </span>
                    </td>

                    {/* Price */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-black text-navy-950">₹{p.price}</span>
                      {p.originalPrice && p.originalPrice > p.price && (
                        <span className="text-[10px] text-gray-400 line-through ml-1.5">
                          ₹{p.originalPrice}
                        </span>
                      )}
                      {p.sizePrices && Object.keys(p.sizePrices).length > 0 && (() => {
                        const vals = Object.values(p.sizePrices).map(Number).filter((v) => Number.isFinite(v) && v > 0);
                        if (vals.length === 0) return null;
                        const minP = Math.min(...vals);
                        const maxP = Math.max(...vals);
                        return (
                          <div className="text-[10px] font-semibold text-brand-700 mt-0.5">
                            {minP === maxP ? `Size price: ₹${minP}` : `Sizes: ₹${minP}–₹${maxP}`}
                          </div>
                        );
                      })()}
                      <div className="mt-1">
                        {!shippingSettings.shippingEnabled ? (
                          <span className="inline-block text-[9px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                            Store Shipping OFF
                          </span>
                        ) : p.shippingCharge === 0 ? (
                          <span className="inline-block text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Free Shipping (₹0)
                          </span>
                        ) : p.shippingCharge !== undefined && p.shippingCharge !== null ? (
                          <span className="inline-block text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            Shipping: ₹{p.shippingCharge}
                          </span>
                        ) : (
                          <span className="inline-block text-[9px] font-semibold px-1.5 py-0.5 rounded bg-gray-50 text-gray-500 border border-gray-200">
                            Default Shipping
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        onClick={() => handleToggleStatus(p)}
                        className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer transition ${
                          p.inStock !== false
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-red-100 text-red-800 hover:bg-red-200'
                        }`}
                        title="Click to toggle status"
                      >
                        {p.inStock !== false ? (
                          <>
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            <span>In Stock</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-red-600" />
                            <span>Inactive</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Home Bottom Eye Toggle Button */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleToggleHomeShowcase(p)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition shadow-2xs ${
                          homeProductIds.has(p.id)
                            ? 'bg-brand-50 text-brand-700 border border-brand-200/80 hover:bg-brand-100'
                            : 'bg-gray-100 text-gray-400 hover:bg-gray-200 hover:text-navy-950'
                        }`}
                        title={
                          homeProductIds.has(p.id)
                            ? 'Showing on Homepage Bottom Banner Showcase (Click to hide)'
                            : 'Click to show on Homepage Bottom Banner Showcase'
                        }
                      >
                        {homeProductIds.has(p.id) ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-brand-600" />
                            <span>On Home</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hidden</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Reorder Buttons */}
                    {isReorderingMode && (
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
                          <button
                            onClick={() => handleMoveProduct(idx, 'top')}
                            title="Move to Top"
                            className="p-1 hover:bg-white rounded-lg text-gray-700 transition"
                          >
                            <span className="text-[10px] font-black uppercase px-1">Top</span>
                          </button>
                          <button
                            onClick={() => handleMoveProduct(idx, 'up')}
                            disabled={idx === 0}
                            title="Move Up"
                            className="p-1 hover:bg-white rounded-lg text-gray-700 disabled:opacity-30 transition"
                          >
                            <MoveUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleMoveProduct(idx, 'down')}
                            disabled={idx === reorderedItems.length - 1}
                            title="Move Down"
                            className="p-1 hover:bg-white rounded-lg text-gray-700 disabled:opacity-30 transition"
                          >
                            <MoveDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleMoveProduct(idx, 'bottom')}
                            title="Move to Bottom"
                            className="p-1 hover:bg-white rounded-lg text-gray-700 transition"
                          >
                            <span className="text-[10px] font-black uppercase px-1">End</span>
                          </button>
                        </div>
                      </td>
                    )}

                    {/* Actions */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-navy-950 hover:bg-gray-100 transition"
                          title="Edit Product"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteCandidate(p)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Delete Product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="p-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-gray-50/50">
          <span className="text-xs text-gray-500">
            Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} products
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <span className="text-xs font-bold text-navy-950 px-2">
              Page {page} of {totalPages}
            </span>

            <button
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-7 border border-gray-200 shadow-2xl space-y-5 my-6 max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 flex-shrink-0">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-navy-950">
                  {editingProduct ? 'Edit Product' : 'Add New Product'}
                </h2>
                <p className="text-xs text-gray-500">
                  Configure pricing, crossed-out MRP, colors, reviews & additional information
                </p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-gray-100 flex-shrink-0">
              {[
                { id: 'basic', label: 'Pricing & Info', icon: DollarSign },
                { id: 'colors', label: 'Colors & Swatches', icon: Palette },
                { id: 'reviews', label: 'Reviews & Rating', icon: Star },
                { id: 'content', label: 'Additional Info & Content', icon: FileText },
                { id: 'sizes', label: 'Sizes & Images', icon: Layers },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeModalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveModalTab(tab.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Form Body (Scrollable) */}
            <form onSubmit={handleFormSubmit} className="space-y-4 overflow-y-auto pr-1 flex-1">
              
              {/* ================= TAB 1: PRICING & BASIC INFO ================= */}
              {activeModalTab === 'basic' && (
                <div className="space-y-4">
                  {/* Product Title */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Product Title *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. School Shoes Black (DLX)"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                    />
                  </div>

                  {/* Brand & Slug */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Brand Name</label>
                      <input
                        type="text"
                        value={formData.brand}
                        onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                        placeholder="e.g. KOSKOOL"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Product URL Slug</label>
                      <input
                        type="text"
                        value={formData.slug}
                        onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                        placeholder="e.g. school-shoes-black-dlx"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  {/* Pricing & Discount */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Selling Price (₹) *</label>
                      <input
                        type="number"
                        required
                        value={formData.price}
                        onChange={(e) => {
                          const p = Number(e.target.value);
                          const orig = formData.originalPrice || p;
                          const disc = orig > p ? Math.round(((orig - p) / orig) * 100) : 0;
                          setFormData({ ...formData, price: p, discountPercent: disc });
                        }}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <span className="text-[10px] text-gray-400">Actual price customer pays</span>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Original MRP (₹)</label>
                      <input
                        type="number"
                        value={formData.originalPrice}
                        onChange={(e) => {
                          const orig = Number(e.target.value);
                          const p = formData.price;
                          const disc = orig > p ? Math.round(((orig - p) / orig) * 100) : 0;
                          setFormData({ ...formData, originalPrice: orig, discountPercent: disc });
                        }}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <span className="text-[10px] text-gray-400">Shown crossed-out (strikethrough)</span>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Discount %</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={formData.discountPercent}
                          onChange={(e) => setFormData({ ...formData, discountPercent: Number(e.target.value) })}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-bold focus:outline-none"
                        />
                        <span className="text-xs font-bold text-gray-500">%</span>
                      </div>
                    </div>
                  </div>

                  {/* Live Price Preview Box matching Image 3 */}
                  <div className="bg-gradient-to-r from-amber-50/70 to-orange-50/50 border border-amber-200/80 rounded-2xl p-3.5">
                    <div className="text-[10px] font-black uppercase text-amber-900 tracking-wider flex items-center gap-1.5 mb-1.5">
                      <Tag className="w-3 h-3 text-brand-600" />
                      <span>Live Storefront Price Display (Customer View)</span>
                    </div>
                    <div className="flex items-baseline gap-3 flex-wrap">
                      <div className="flex items-baseline font-black text-gray-950">
                        <span className="text-sm font-bold mr-0.5 leading-none">₹</span>
                        <span className="text-2xl font-black tracking-tight leading-none">
                          {Number(formData.price || 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      {formData.originalPrice && formData.originalPrice > formData.price && (
                        <span className="text-base text-gray-400 line-through font-semibold decoration-gray-500 decoration-[1.5px]">
                          ₹{Number(formData.originalPrice).toLocaleString('en-IN')}
                        </span>
                      )}

                      {formData.originalPrice && formData.originalPrice > formData.price && (
                        <span className="text-[11px] font-black text-brand-600 bg-white border border-brand-200 px-2 py-0.5 rounded shadow-sm uppercase">
                          {formData.discountPercent || Math.round(((formData.originalPrice - formData.price) / formData.originalPrice) * 100)}% OFF
                        </span>
                      )}

                      <span className="text-[11px] text-gray-500 font-normal">
                        (Inclusive of all taxes)
                      </span>
                    </div>
                  </div>

                  {/* Per-Product Shipping Charges (Default vs Custom Override) */}
                  <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <label className="text-xs font-black text-navy-950 flex items-center gap-1.5">
                          <Truck className="w-4 h-4 text-brand-600" />
                          <span>Product Shipping Charges</span>
                        </label>
                        <p className="text-[11px] text-gray-500">
                          Uses store default shipping by default, or override with any custom fee (₹0 for Free Shipping, ₹100, etc.).
                        </p>
                      </div>

                      <div className="inline-flex rounded-xl bg-white border border-gray-200 p-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, shippingCharge: null })}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
                            formData.shippingCharge === null || formData.shippingCharge === undefined
                              ? 'bg-navy-950 text-white shadow-xs'
                              : 'text-gray-600 hover:text-navy-950'
                          }`}
                        >
                          Use Default
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              shippingCharge:
                                formData.shippingCharge !== null && formData.shippingCharge !== undefined
                                  ? formData.shippingCharge
                                  : shippingSettings.defaultShippingCharge,
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
                            formData.shippingCharge !== null && formData.shippingCharge !== undefined
                              ? 'bg-brand-600 text-white shadow-xs'
                              : 'text-gray-600 hover:text-navy-950'
                          }`}
                        >
                          Add / Override
                        </button>
                      </div>
                    </div>

                    {formData.shippingCharge === null || formData.shippingCharge === undefined ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs">
                        <div className="text-gray-700 font-medium">
                          {!shippingSettings.shippingEnabled ? (
                            <span className="text-emerald-700 font-bold">
                              Store-wide Shipping is OFF → Free Shipping (₹0)
                            </span>
                          ) : shippingSettings.freeShippingThreshold > 0 ? (
                            <span>
                              Default Rule Active: <strong>₹{shippingSettings.defaultShippingCharge}</strong> below ₹
                              {shippingSettings.freeShippingThreshold} • <strong>FREE</strong> on ₹
                              {shippingSettings.freeShippingThreshold}+
                            </span>
                          ) : (
                            <span>
                              Default Rule Active: <strong>₹{shippingSettings.defaultShippingCharge}</strong> flat shipping
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, shippingCharge: 0 })}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold"
                          >
                            Set Free (₹0)
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, shippingCharge: 100 })}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold"
                          >
                            Charge ₹100
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <div className="flex-1 min-w-[160px]">
                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                              Custom Shipping Charge (₹) — Enter 0 for Free
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={formData.shippingCharge}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  shippingCharge: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)),
                                })
                              }
                              className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-xs font-black text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-4">
                            {[
                              { label: 'Free (₹0)', value: 0 },
                              { label: '₹50', value: 50 },
                              { label: '₹100', value: 100 },
                              { label: '₹150', value: 150 },
                            ].map((preset) => (
                              <button
                                key={preset.value}
                                type="button"
                                onClick={() => setFormData({ ...formData, shippingCharge: preset.value })}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                                  Number(formData.shippingCharge) === preset.value
                                    ? 'bg-navy-950 text-white border-navy-950'
                                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setFormData({ ...formData, shippingCharge: null })}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-gray-100 hover:bg-gray-200 text-gray-600"
                            >
                              Reset Default
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] font-semibold text-gray-600">
                          {Number(formData.shippingCharge) === 0 ? (
                            <span className="text-emerald-700">
                              ✓ Override Active: This product will always have FREE shipping (₹0) regardless of cart total.
                            </span>
                          ) : (
                            <span className="text-blue-700">
                              ✓ Override Active: ₹{Number(formData.shippingCharge)} shipping charge will apply when this product is ordered.
                            </span>
                          )}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Category, Gender, Closure Type */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-gray-700">Category</label>
                        <Link
                          href="/admin/categories"
                          target="_blank"
                          className="text-[10px] text-brand-600 hover:underline font-bold"
                          title="Manage Categories in Category Section"
                        >
                          + Manage
                        </Link>
                      </div>
                      <select
                        value={formData.productType}
                        onChange={(e) => setFormData({ ...formData, productType: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      >
                        {availableCategories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Gender / Dept</label>
                      <select
                        value={formData.gender}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs text-navy-950 font-bold focus:outline-none"
                      >
                        <option value="boys">Boys</option>
                        <option value="girls">Girls</option>
                        <option value="kids">Kids</option>
                        <option value="mens">Mens</option>
                        <option value="women">Women</option>
                        <option value="unisex">Unisex</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Closure Type</label>
                      <input
                        type="text"
                        value={formData.closureType}
                        onChange={(e) => setFormData({ ...formData, closureType: e.target.value })}
                        placeholder="e.g. Velcro Hook-and-Loop"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs text-navy-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Stock & Badges */}
                  <div className="flex items-center gap-4 pt-1 flex-wrap">
                    <label className="inline-flex items-center gap-2 cursor-pointer bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">
                      <input
                        type="checkbox"
                        checked={formData.inStock !== false}
                        onChange={(e) => setFormData({ ...formData, inStock: e.target.checked })}
                        className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                      />
                      <span>In Stock</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">
                      <input
                        type="checkbox"
                        checked={!!formData.isPopular}
                        onChange={(e) => setFormData({ ...formData, isPopular: e.target.checked })}
                        className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                      />
                      <span>Popular Pick / Bestseller</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700">
                      <input
                        type="checkbox"
                        checked={!!formData.isNewArrival}
                        onChange={(e) => setFormData({ ...formData, isNewArrival: e.target.checked })}
                        className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                      />
                      <span>New Arrival</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer bg-brand-50 px-3 py-2 rounded-xl border border-brand-200 text-xs font-bold text-brand-800">
                      <input
                        type="checkbox"
                        checked={!!formData.showOnHomepage}
                        onChange={(e) => setFormData({ ...formData, showOnHomepage: e.target.checked })}
                        className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                      />
                      <Eye className="w-4 h-4 text-brand-600" />
                      <span>Show on Homepage (Bottom Banner Showcase)</span>
                    </label>
                  </div>
                </div>
              )}

              {/* ================= TAB 2: COLORS & SWATCHES ================= */}
              {activeModalTab === 'colors' && (
                <div className="space-y-5">
                  {/* Add New Color (Circle Picker + Custom Name -> Saved for All Upcoming Products) */}
                  <div className="bg-gradient-to-br from-gray-50 to-white border border-gray-200 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-navy-950 flex items-center gap-1.5">
                          <Palette className="w-4 h-4 text-brand-600" />
                          <span>Create & Save New Colour Tag</span>
                        </h4>
                        <p className="text-[11px] text-gray-500">
                          Click the circle to pick any colour, write your own name, and save it for this & all upcoming products.
                        </p>
                      </div>
                      {newColorName.trim() && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                          <span>Preview:</span>
                          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-xl border border-black bg-gray-50 text-xs font-bold text-gray-900 shadow-sm">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15 inline-block shrink-0"
                              style={{ backgroundColor: newColorHex }}
                            />
                            <span>{newColorName.trim()}</span>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* Circular Color Picker */}
                      <label
                        className="relative flex items-center gap-2 cursor-pointer group"
                        title="Click circle to choose colour"
                      >
                        <input
                          type="color"
                          value={newColorHex}
                          onChange={(e) => setNewColorHex(e.target.value)}
                          className="sr-only"
                        />
                        <span
                          className="w-10 h-10 rounded-full border-2 border-gray-300 group-hover:border-navy-950 shadow-sm transition-transform group-hover:scale-105 inline-block shrink-0"
                          style={{ backgroundColor: newColorHex }}
                        />
                        <span className="text-[11px] font-mono font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg px-2 py-1">
                          {newColorHex.toUpperCase()}
                        </span>
                      </label>

                      {/* Custom Color Name Input */}
                      <input
                        type="text"
                        value={newColorName}
                        onChange={(e) => setNewColorName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddAndSaveNewColor();
                          }
                        }}
                        placeholder="Write colour name (e.g. Midnight Blue, Cherry Red)"
                        className="flex-1 min-w-[200px] bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-semibold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />

                      <button
                        type="button"
                        onClick={handleAddAndSaveNewColor}
                        disabled={!newColorName.trim()}
                        className="inline-flex items-center gap-1.5 text-xs font-bold bg-navy-950 text-white hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2.5 rounded-xl transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add & Save Colour</span>
                      </button>
                    </div>
                  </div>

                  {/* Saved Colours Palette (Choose Older Colours) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-xs font-bold text-gray-800">
                          Saved Colours Palette (Click to Add / Remove on This Product)
                        </label>
                        <p className="text-[11px] text-gray-400">
                          Includes all your previously saved colours — click any tag to select it for this product
                        </p>
                      </div>
                      <span className="text-[10px] font-semibold text-gray-400">
                        {savedColors.length} saved
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {savedColors.map((sc) => {
                        const key = sc.name.trim().toLowerCase();
                        const isSelected =
                          (formData.colours || []).some((c: string) => c.trim().toLowerCase() === key) ||
                          (formData.colorVariants || []).some((v: ColorVariant) => v.name.trim().toLowerCase() === key);
                        return (
                          <div key={sc.name} className="relative group inline-flex items-center">
                            <button
                              type="button"
                              onClick={() => handleToggleProductColor(sc)}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition cursor-pointer ${
                                isSelected
                                  ? 'border-black bg-gray-50 font-bold text-gray-950 shadow-sm ring-1 ring-black/10 pr-7'
                                  : 'border-gray-200 bg-white hover:border-gray-400 text-gray-700 font-medium pr-6'
                              }`}
                              title={isSelected ? `Remove ${sc.name} from product` : `Add ${sc.name} to product`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 inline-block shrink-0 shadow-xs"
                                style={{ backgroundColor: sc.hex }}
                              />
                              <span>{sc.name}</span>
                              {isSelected && <Check className="w-3 h-3 text-emerald-600 ml-0.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSavedColor(sc.name);
                              }}
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition text-[10px]"
                              title={`Delete "${sc.name}" from saved palette`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Primary Colour & Available Colours */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                    {/* Primary Colour */}
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Primary Selected Colour *
                      </label>
                      <input
                        type="text"
                        value={formData.primaryColour}
                        onChange={(e) => setFormData({ ...formData, primaryColour: e.target.value })}
                        placeholder="e.g. Black, Tan, Olive, Navy"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <span className="text-[10px] text-gray-400">Shown next to "Colour:" label</span>
                    </div>

                    {/* Available Colours text */}
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Available Colours (Comma Separated)
                      </label>
                      <input
                        type="text"
                        value={(formData.colours || []).join(', ')}
                        onChange={(e) => {
                          const parsed = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                          setFormData({ ...formData, colours: parsed });
                        }}
                        placeholder="e.g. Black, Tan, Olive, Brown"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <span className="text-[10px] text-gray-400">List of all colours for this item</span>
                    </div>
                  </div>

                  {/* Color Variants (Swatches on Product Page) */}
                  <div className="space-y-3 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-xs font-bold text-gray-800">
                          Color Swatch Variants (Thumbnails on Product Page)
                        </label>
                        <p className="text-[11px] text-gray-400">
                          Each variant appears as a clickable colour tag on the product page
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {formData.colours && formData.colours.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const existingMap = new Map<string, ColorVariant>();
                              (formData.colorVariants || []).forEach((v: ColorVariant) => {
                                existingMap.set(v.name.trim().toLowerCase(), v);
                              });
                              const savedMap = new Map<string, string>();
                              savedColors.forEach((sc) => savedMap.set(sc.name.trim().toLowerCase(), sc.hex));

                              const created = formData.colours.map((c: string, idx: number) => {
                                const key = c.trim().toLowerCase();
                                const prevVar = existingMap.get(key);
                                return {
                                  name: c,
                                  hex: prevVar?.hex || savedMap.get(key) || getColorHex(c),
                                  image: prevVar?.image || formData.images[idx] || formData.images[0] || '',
                                };
                              });
                              setFormData({ ...formData, colorVariants: created });
                            }}
                            className="text-[10px] font-bold text-brand-600 hover:text-brand-700 bg-brand-50 hover:bg-brand-100 px-2.5 py-1 rounded-lg transition"
                          >
                            Populate from Colours
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleAddColorVariant}
                          className="inline-flex items-center gap-1 text-[11px] font-bold bg-navy-950 text-white hover:bg-brand-600 px-3 py-1.5 rounded-xl transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Variant</span>
                        </button>
                      </div>
                    </div>

                    {/* Variant list */}
                    {(!formData.colorVariants || formData.colorVariants.length === 0) ? (
                      <div className="border border-dashed border-gray-300 rounded-2xl p-6 text-center text-xs text-gray-500 bg-gray-50">
                        <Palette className="w-6 h-6 text-gray-400 mx-auto mb-1.5" />
                        <p className="font-semibold text-gray-700">No color variants created yet</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Select colours above, create a new colour, or click "Add Variant"
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {formData.colorVariants.map((variant: ColorVariant, vIdx: number) => {
                          const resolvedHex = variant.hex || getColorHex(variant.name);
                          const linkedProduct = variant.slug
                            ? allHostedProducts.find((p) => p.slug === variant.slug)
                            : undefined;
                          const displayThumb = linkedProduct?.images?.[0] || variant.image;
                          const displayLinkedName = linkedProduct?.name || variant.productName || variant.slug;
                          const isPickerOpen = openProductPickerIdx === vIdx;
                          const q = productPickerSearch.trim().toLowerCase();
                          const filteredPickerProducts = allHostedProducts.filter((p) => {
                            if (!q) return true;
                            return (
                              p.name.toLowerCase().includes(q) ||
                              p.slug.toLowerCase().includes(q) ||
                              (p.primaryColour || '').toLowerCase().includes(q) ||
                              (p.productType || '').toLowerCase().includes(q)
                            );
                          });

                          return (
                            <div
                              key={vIdx}
                              className="bg-gray-50 border border-gray-200 rounded-2xl p-3 space-y-2.5"
                            >
                              <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                                {/* Thumbnail preview */}
                                <div className="relative w-12 h-12 rounded-xl bg-white border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
                                  {displayThumb ? (
                                    <Image src={displayThumb} alt={variant.name} fill className="object-contain p-1" />
                                  ) : (
                                    <Palette className="w-5 h-5 text-gray-400" />
                                  )}
                                </div>

                                {/* Circle Color Picker for this variant */}
                                <label
                                  className="cursor-pointer flex-shrink-0"
                                  title="Click circle to change colour"
                                >
                                  <input
                                    type="color"
                                    value={resolvedHex}
                                    onChange={(e) => handleUpdateColorVariant(vIdx, 'hex', e.target.value)}
                                    className="sr-only"
                                  />
                                  <span
                                    className="w-7 h-7 rounded-full border-2 border-gray-300 hover:border-navy-950 shadow-xs inline-block"
                                    style={variant.hex ? { backgroundColor: variant.hex } : getColorStyle(variant.name)}
                                  />
                                </label>

                                {/* Name input */}
                                <div className="w-32 flex-shrink-0">
                                  <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Colour Name</label>
                                  <input
                                    type="text"
                                    value={variant.name}
                                    onChange={(e) => handleUpdateColorVariant(vIdx, 'name', e.target.value)}
                                    placeholder="e.g. Tan"
                                    className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-navy-950 font-semibold focus:outline-none focus:ring-1 focus:ring-brand-500"
                                  />
                                </div>

                                {/* Linked Hosted Product Selector */}
                                <div className="flex-1 min-w-[200px]">
                                  <label className="block text-[10px] font-bold text-gray-600 mb-0.5">
                                    Linked Hosted Product (Clicking colour opens this product)
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenProductPickerIdx(isPickerOpen ? null : vIdx);
                                        setProductPickerSearch('');
                                      }}
                                      className={`flex-1 flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-xs transition text-left cursor-pointer ${
                                        variant.slug
                                          ? 'bg-white border-brand-300 text-navy-950 font-semibold hover:border-brand-500'
                                          : 'bg-white border-gray-200 text-gray-500 hover:border-gray-400'
                                      }`}
                                    >
                                      <span className="flex items-center gap-2 truncate">
                                        <Link2 className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                        <span className="truncate">
                                          {variant.slug
                                            ? displayLinkedName
                                            : 'Choose / Link a hosted product...'}
                                        </span>
                                      </span>
                                      <ChevronDown className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform ${isPickerOpen ? 'rotate-180' : ''}`} />
                                    </button>

                                    {variant.slug && (
                                      <button
                                        type="button"
                                        onClick={() => handleLinkProductToVariant(vIdx, null)}
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition shrink-0"
                                        title="Unlink product"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Delete variant */}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveColorVariant(vIdx)}
                                  className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition flex-shrink-0"
                                  title="Delete variant"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Searchable & Scrollable Hosted Product Picker Dropdown */}
                              {isPickerOpen && (
                                <div className="bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                                  {/* Search Bar */}
                                  <div className="p-2 border-b border-gray-100 flex items-center gap-2 bg-gray-50/70">
                                    <Search className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-1" />
                                    <input
                                      type="text"
                                      autoFocus
                                      value={productPickerSearch}
                                      onChange={(e) => setProductPickerSearch(e.target.value)}
                                      placeholder="Search hosted products by name, colour, or slug..."
                                      className="w-full bg-transparent text-xs text-navy-950 placeholder:text-gray-400 focus:outline-none py-1"
                                    />
                                    {productPickerSearch && (
                                      <button
                                        type="button"
                                        onClick={() => setProductPickerSearch('')}
                                        className="text-gray-400 hover:text-gray-600 p-0.5"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>

                                  {/* Scrollable Product List */}
                                  <div className="max-h-56 overflow-y-auto divide-y divide-gray-100">
                                    {filteredPickerProducts.length === 0 ? (
                                      <div className="p-4 text-center text-xs text-gray-400">
                                        No hosted products match "{productPickerSearch}"
                                      </div>
                                    ) : (
                                      filteredPickerProducts.map((hp) => {
                                        const isLinked = variant.slug === hp.slug;
                                        return (
                                          <button
                                            key={hp.id}
                                            type="button"
                                            onClick={() => handleLinkProductToVariant(vIdx, hp)}
                                            className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-brand-50/60 transition cursor-pointer ${
                                              isLinked ? 'bg-brand-50' : ''
                                            }`}
                                          >
                                            <div className="relative w-9 h-9 rounded-lg bg-gray-50 border border-gray-200 overflow-hidden shrink-0">
                                              {hp.images?.[0] ? (
                                                <Image src={hp.images[0]} alt={hp.name} fill className="object-contain p-0.5" />
                                              ) : (
                                                <Package className="w-4 h-4 text-gray-400 m-auto mt-2" />
                                              )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                              <div className="text-xs font-bold text-navy-950 truncate">
                                                {hp.name}
                                              </div>
                                              <div className="text-[10px] text-gray-500 flex items-center gap-2 truncate">
                                                <span>₹{hp.price}</span>
                                                <span>•</span>
                                                <span>{hp.primaryColour}</span>
                                                <span>•</span>
                                                <span className="font-mono text-gray-400 truncate">{hp.slug}</span>
                                              </div>
                                            </div>
                                            {isLinked && (
                                              <Check className="w-4 h-4 text-brand-600 shrink-0" />
                                            )}
                                          </button>
                                        );
                                      })
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================= TAB 3: REVIEWS & RATINGS ================= */}
              {activeModalTab === 'reviews' && (
                <div className="space-y-4">
                  <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4">
                    <div className="text-xs font-bold text-amber-900 mb-1 flex items-center gap-1.5">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                      <span>Product Reviews & Customer Rating Settings</span>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      These values are shown next to the stars directly under the product title on the product detail page.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Star Rating */}
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Star Rating (Out of 5.0)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        value={formData.rating}
                        onChange={(e) => setFormData({ ...formData, rating: Number(e.target.value) })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <span className="text-[10px] text-gray-400">e.g. 4.8, 4.9, 5.0</span>
                    </div>

                    {/* Review Count */}
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Total Reviews Count
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.reviewCount}
                        onChange={(e) => setFormData({ ...formData, reviewCount: Number(e.target.value) })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                      />
                      <span className="text-[10px] text-gray-400">e.g. 100, 248, 520 reviews</span>
                    </div>
                  </div>

                  {/* Live Star Review Preview */}
                  <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                    <div className="text-[10px] font-black uppercase text-gray-500 tracking-wider mb-2">
                      Live Storefront Review Preview
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-5 h-5 ${
                              i < Math.floor(formData.rating || 5)
                                ? 'fill-amber-400 text-amber-400'
                                : i < (formData.rating || 5)
                                ? 'fill-amber-300 text-amber-300'
                                : 'fill-gray-200 text-gray-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-sm font-bold text-gray-900">
                        {formData.rating}
                      </span>
                      <span className="text-xs text-gray-600 font-medium">
                        ({formData.reviewCount ?? 100} reviews)
                      </span>
                    </div>
                  </div>

                  {/* Live Product Comments List & Admin Delete Section */}
                  <div className="pt-4 border-t border-gray-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-brand-600" />
                        <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                          Customer Comments for this Product ({productReviews.length})
                        </span>
                      </div>
                      <Link
                        href="/admin/reviews"
                        className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1"
                      >
                        <span>All Reviews</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {loadingProductReviews ? (
                      <div className="py-6 text-center text-xs text-gray-400">Loading comments...</div>
                    ) : productReviews.length === 0 ? (
                      <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl text-center text-xs text-gray-500">
                        No customer comments currently attached to this product.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                        {productReviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="p-3 bg-white border border-gray-200 rounded-xl flex items-start justify-between gap-3 text-xs shadow-sm hover:border-gray-300 transition"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-gray-900">{rev.user_name}</span>
                                <div className="flex items-center">
                                  {[...Array(5)].map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`w-3 h-3 ${
                                        i < rev.rating
                                          ? 'fill-amber-400 text-amber-400'
                                          : 'fill-gray-200 text-gray-200'
                                      }`}
                                    />
                                  ))}
                                </div>
                                <span className="text-[10px] text-gray-400">
                                  {new Date(rev.created_at).toLocaleDateString()}
                                </span>
                              </div>
                              {rev.title && (
                                <p className="font-semibold text-gray-800 truncate">{rev.title}</p>
                              )}
                              <p className="text-gray-600 line-clamp-2">{rev.comment}</p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteSpecificReview(rev.id)}
                              disabled={deletingProductReviewId === rev.id}
                              title="Delete this comment from product"
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================= TAB 4: ADDITIONAL INFO & POLICIES ================= */}
              {activeModalTab === 'content' && (
                <div className="space-y-4">
                  {/* Category Buttons / Options (KIDS, BOYS, GIRLS) */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Category Badges / Filter Buttons (Shown above size picker)
                    </label>
                    <input
                      type="text"
                      value={(formData.categoryOptions || []).join(', ')}
                      onChange={(e) => {
                        const parsed = e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
                        setFormData({ ...formData, categoryOptions: parsed });
                      }}
                      placeholder="e.g. KIDS, BOYS, GIRLS or MENS, BOYS"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 font-bold focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-gray-400">Quick presets:</span>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, categoryOptions: ['KIDS', 'BOYS', 'GIRLS'] })}
                        className="text-[10px] text-brand-600 hover:underline font-bold"
                      >
                        [KIDS, BOYS, GIRLS]
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, categoryOptions: ['MENS', 'BOYS'] })}
                        className="text-[10px] text-brand-600 hover:underline font-bold"
                      >
                        [MENS, BOYS]
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, categoryOptions: ['WOMENS', 'GIRLS'] })}
                        className="text-[10px] text-brand-600 hover:underline font-bold"
                      >
                        [WOMENS, GIRLS]
                      </button>
                    </div>
                  </div>

                  {/* Additional Information (Accordion Tab 2) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-gray-700">
                        Additional Information (Accordion Tab on Product Page)
                      </label>
                      <button
                        type="button"
                        onClick={insertFootwearTemplate}
                        className="text-[10px] font-bold text-brand-600 hover:underline"
                      >
                        Insert Default Footwear Info
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={formData.additionalInfo || ''}
                      onChange={(e) => setFormData({ ...formData, additionalInfo: e.target.value })}
                      placeholder="Manufactured by: KOSKOOL Footwear, Sector 2, Bawana Industrial Area, Delhi - 110039...&#10;Commodity: Footwear&#10;Country of Origin: India&#10;Customer Care: +91 8130458265..."
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 leading-relaxed font-sans"
                    />
                    <span className="text-[10px] text-gray-400">
                      Displayed inside the collapsible "Additional Information" accordion
                    </span>
                  </div>

                  {/* Shipping and Returns (Accordion Tab 3) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-gray-700">
                        Shipping and Returns Policy (Accordion Tab on Product Page)
                      </label>
                      <button
                        type="button"
                        onClick={insertShippingTemplate}
                        className="text-[10px] font-bold text-brand-600 hover:underline"
                      >
                        Insert Default Shipping Policy
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={formData.shippingInfo || ''}
                      onChange={(e) => setFormData({ ...formData, shippingInfo: e.target.value })}
                      placeholder="Eligible for 7 day easy return policy...&#10;Estimated delivery: 2 to 6 working days..."
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 leading-relaxed font-sans"
                    />
                  </div>

                  {/* Product Description */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Product Description</label>
                    <textarea
                      rows={3}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Specially engineered for school uniform daily compliance and playground stamina..."
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                  </div>

                  {/* Key Features */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Key Features (One feature per line)
                    </label>
                    <textarea
                      rows={3}
                      value={(formData.features || []).join('\n')}
                      onChange={(e) => {
                        const feats = e.target.value.split('\n').filter((f) => f.trim().length > 0);
                        setFormData({ ...formData, features: feats });
                      }}
                      placeholder="Dual Adjustable Hook-and-Loop Straps&#10;Ergonomic Cushioned Comfort Footbed&#10;Lightweight Flexible PU Sole"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-sans"
                    />
                  </div>

                  {/* Material Composition */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Material Composition</label>
                    <input
                      type="text"
                      value={formData.material}
                      onChange={(e) => {
                        const nextMat = e.target.value;
                        setFormData((prev: any) => ({
                          ...prev,
                          material: nextMat,
                          specifications: syncSpecRowValue(prev.specifications, 'Material', prev.material, nextMat),
                        }));
                      }}
                      placeholder="e.g. Scuff-resistant synthetic leather + high-grip rubber"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs text-navy-950 focus:outline-none"
                    />
                  </div>

                  {/* View Details: Product Specifications */}
                  <div className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className="block text-xs font-bold text-navy-950">
                            Product Specifications (Shown in &ldquo;View Details&rdquo;)
                          </label>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                              specsStatus === 'saved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {specsStatus === 'saved' ? 'Synced with Supabase' : 'Webpage Defaults (Save to persist)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500">
                          Synced with the &ldquo;View Details&rdquo; Specification table on the product page.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={insertDefaultSpecsTemplate}
                          className="text-[10px] font-bold text-brand-600 hover:underline"
                        >
                          Reset to Webpage Defaults
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              specifications: [...(formData.specifications || []), { label: '', value: '' }],
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-navy-950 text-white text-[10px] font-bold hover:bg-navy-900"
                        >
                          <Plus className="w-3 h-3" /> Add Row
                        </button>
                      </div>
                    </div>

                    {(formData.specifications || []).length > 0 && (
                      <div className="space-y-2">
                        {(formData.specifications || []).map((spec: ProductSpecItem, idx: number) => (
                          <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={spec.label}
                              onChange={(e) => {
                                const next = [...(formData.specifications || [])];
                                next[idx] = { ...next[idx], label: e.target.value };
                                setFormData({ ...formData, specifications: next });
                              }}
                              placeholder="Label (e.g. Feature)"
                              className="col-span-5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            />
                            <input
                              type="text"
                              value={spec.value}
                              onChange={(e) => {
                                const next = [...(formData.specifications || [])];
                                next[idx] = { ...next[idx], value: e.target.value };
                                setFormData({ ...formData, specifications: next });
                              }}
                              placeholder="Value (e.g. Breathable)"
                              className="col-span-6 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (formData.specifications || []).filter((_: any, i: number) => i !== idx);
                                setFormData({ ...formData, specifications: next });
                              }}
                              className="col-span-1 text-red-500 hover:text-red-700 flex items-center justify-center p-1"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* View Details: Trade Information */}
                  <div className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className="block text-xs font-bold text-navy-950">
                            Trade Information (Shown in &ldquo;View Details&rdquo;)
                          </label>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                              tradeStatus === 'saved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {tradeStatus === 'saved' ? 'Synced with Supabase' : 'Webpage Defaults (Save to persist)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500">
                          MOQ, supply ability, and delivery timeline shown in &ldquo;View Details&rdquo;.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={insertDefaultTradeTemplate}
                          className="text-[10px] font-bold text-brand-600 hover:underline"
                        >
                          Reset to Webpage Defaults
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              tradeInfo: [...(formData.tradeInfo || []), { label: '', value: '' }],
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-navy-950 text-white text-[10px] font-bold hover:bg-navy-900"
                        >
                          <Plus className="w-3 h-3" /> Add Row
                        </button>
                      </div>
                    </div>

                    {(formData.tradeInfo || []).length > 0 && (
                      <div className="space-y-2">
                        {(formData.tradeInfo || []).map((item: ProductSpecItem, idx: number) => (
                          <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={item.label}
                              onChange={(e) => {
                                const next = [...(formData.tradeInfo || [])];
                                next[idx] = { ...next[idx], label: e.target.value };
                                setFormData({ ...formData, tradeInfo: next });
                              }}
                              placeholder="Label (e.g. Minimum Order Quantity)"
                              className="col-span-5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            />
                            <input
                              type="text"
                              value={item.value}
                              onChange={(e) => {
                                const next = [...(formData.tradeInfo || [])];
                                next[idx] = { ...next[idx], value: e.target.value };
                                setFormData({ ...formData, tradeInfo: next });
                              }}
                              placeholder="Value (e.g. 1 Pair (Retail) / 100+ Pairs (Institutional))"
                              className="col-span-6 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (formData.tradeInfo || []).filter((_: any, i: number) => i !== idx);
                                setFormData({ ...formData, tradeInfo: next });
                              }}
                              className="col-span-1 text-red-500 hover:text-red-700 flex items-center justify-center p-1"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Product FAQs */}
                  <div className="p-4 rounded-2xl border border-gray-200 bg-gray-50/70 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className="block text-xs font-bold text-navy-950">
                            Product FAQs (Shown in &ldquo;FAQs&rdquo; Accordion)
                          </label>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                              faqsStatus === 'saved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {faqsStatus === 'saved' ? 'Synced with Supabase' : 'Webpage Defaults (Save to persist)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500">
                          Synced with the &ldquo;FAQs&rdquo; accordion on the product page.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={insertDefaultFaqsTemplate}
                          className="text-[10px] font-bold text-brand-600 hover:underline"
                        >
                          Reset to Webpage Defaults
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              faqs: [...(formData.faqs || []), { question: '', answer: '' }],
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-navy-950 text-white text-[10px] font-bold hover:bg-navy-900"
                        >
                          <Plus className="w-3 h-3" /> Add FAQ
                        </button>
                      </div>
                    </div>

                    {(formData.faqs || []).length > 0 && (
                      <div className="space-y-3">
                        {(formData.faqs || []).map((faq: ProductFaqItem, idx: number) => (
                          <div key={idx} className="p-3 rounded-xl bg-white border border-gray-200 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-extrabold text-brand-600 uppercase">FAQ #{idx + 1}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = (formData.faqs || []).filter((_: any, i: number) => i !== idx);
                                  setFormData({ ...formData, faqs: next });
                                }}
                                className="text-red-500 hover:text-red-700 text-[10px] font-bold inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" /> Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              value={faq.question}
                              onChange={(e) => {
                                const next = [...(formData.faqs || [])];
                                next[idx] = { ...next[idx], question: e.target.value };
                                setFormData({ ...formData, faqs: next });
                              }}
                              placeholder="Question (e.g. How do I ensure the right fit?)"
                              className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-navy-950 font-semibold focus:outline-none focus:ring-1 focus:ring-brand-500"
                            />
                            <textarea
                              rows={2}
                              value={faq.answer}
                              onChange={(e) => {
                                const next = [...(formData.faqs || [])];
                                next[idx] = { ...next[idx], answer: e.target.value };
                                setFormData({ ...formData, faqs: next });
                              }}
                              placeholder="Answer..."
                              className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================= TAB 5: SIZES & IMAGES ================= */}
              {activeModalTab === 'sizes' && (
                <div className="space-y-4">
                  {/* School Wing & Sizes */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1.5">
                        School Shoes Style &amp; Customised Schools
                      </label>
                      <div className="flex items-center gap-2 flex-wrap">
                        {[
                          { id: 'laces', label: 'Laces' },
                          { id: 'velcro', label: 'Velcro' },
                          { id: 'knitting', label: 'Knitting' },
                          { id: 'mm-public-school', label: 'MM Public School' },
                          { id: 'yuvashakti-model-school-sec-rohini', label: 'Yuvashakti Model School Sec Rohini' },
                          { id: 'yuvashakti-model-school-budh-vihar', label: 'Yuvashakti Model School Budh Vihar' },
                          { id: 'jaspal-kaur-school', label: 'Jaspal Kaur School' },
                          { id: 'mata-jai-kaur-school', label: 'Mata Jai Kaur School' },
                          { id: 'maxfort-dwarka', label: 'Maxfort Dwarka' },
                        ].map((tag) => {
                          const isChecked = formData.schoolLevel?.includes(tag.id);
                          return (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => {
                                const current = formData.schoolLevel || [];
                                const updated = current.includes(tag.id)
                                  ? current.filter((w: string) => w !== tag.id)
                                  : [...current, tag.id];
                                setFormData({ ...formData, schoolLevel: updated });
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                                isChecked
                                  ? 'bg-navy-950 text-white shadow-sm'
                                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                            >
                              {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                              <span>{tag.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-gray-700">
                          Available Sizes (Click to toggle)
                        </label>
                        <span className="text-[11px] text-gray-400">
                          {formData.sizes?.length || 0} selected
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                          '7C', '8C', '9C', '10C', '11C', '12C', '13C',
                          '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'
                        ].map((sz) => {
                          const isChecked = formData.sizes?.includes(sz);
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                const current = formData.sizes || [];
                                const updated = current.includes(sz)
                                  ? current.filter((s: string) => s !== sz)
                                  : [...current, sz];
                                setFormData({ ...formData, sizes: updated });
                              }}
                              className={`min-w-8 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                                isChecked
                                  ? 'bg-brand-600 text-white shadow-sm'
                                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Size Adder */}
                      <div className="flex items-center gap-2 mt-2">
                        <input
                          type="text"
                          value={customSizeInput}
                          onChange={(e) => setCustomSizeInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomSize();
                            }
                          }}
                          placeholder="Add custom size (e.g. 12, S, M)"
                          className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-navy-950 focus:outline-none w-48"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomSize}
                          className="px-3 py-1 bg-gray-200 hover:bg-gray-300 rounded-lg text-xs font-bold text-gray-800 transition"
                        >
                          + Add Size
                        </button>
                      </div>
                    </div>

                    {/* Size-Based Pricing */}
                    <div className="space-y-2.5 pt-3 border-t border-gray-100">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <label className="block text-xs font-bold text-gray-700">
                            Size-Based Pricing (Optional)
                          </label>
                          <p className="text-[11px] text-gray-400">
                            Set a different price per size. Leave blank to use base price (₹{formData.price || 0}).
                          </p>
                        </div>
                        {(formData.sizes?.length || 0) > 0 && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleFillAllSizePrices}
                              className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold transition"
                            >
                              Fill Empty (₹{formData.price || 0})
                            </button>
                            {formData.sizePrices && Object.keys(formData.sizePrices).length > 0 && (
                              <button
                                type="button"
                                onClick={handleClearAllSizePrices}
                                className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-[11px] font-bold transition"
                              >
                                Clear All
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {(!formData.sizes || formData.sizes.length === 0) ? (
                        <div className="text-xs text-gray-400 bg-gray-50 border border-dashed border-gray-200 rounded-xl p-3 text-center">
                          Select or add at least one size above to configure size-wise pricing.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {formData.sizes.map((sz: string) => {
                            const customPrice = formData.sizePrices?.[sz];
                            const hasCustom = customPrice !== undefined && customPrice !== null && customPrice !== '';
                            return (
                              <div
                                key={sz}
                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition ${
                                  hasCustom
                                    ? 'bg-brand-50/40 border-brand-200'
                                    : 'bg-gray-50 border-gray-200'
                                }`}
                              >
                                <span className="text-xs font-black text-navy-950 min-w-[2rem]">
                                  {sz}
                                </span>
                                <div className="relative flex-1">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-gray-400">
                                    ₹
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={hasCustom ? customPrice : ''}
                                    onChange={(e) => handleSizePriceChange(sz, e.target.value)}
                                    placeholder={String(formData.price || 0)}
                                    className="w-full bg-white border border-gray-200 rounded-lg pl-5 pr-2 py-1 text-xs font-bold text-navy-950 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Supabase Storage Image Uploader */}
                  <div className="space-y-2 pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-gray-700">
                        Product Images
                      </label>
                      <span className="text-[11px] text-gray-400">First image is primary thumbnail</span>
                    </div>

                    {/* Upload Trigger */}
                    <div className="flex items-center gap-3">
                      <label className="cursor-pointer inline-flex items-center gap-2 bg-gray-100 hover:bg-gray-200 text-navy-950 px-4 py-2 rounded-xl text-xs font-bold transition">
                        <Upload className="w-4 h-4 text-brand-600" />
                        <span>Upload Product Images</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={handleImageFileChange}
                          className="hidden"
                        />
                      </label>
                      {uploadingImage && (
                        <span className="text-xs text-brand-600 font-bold animate-pulse">
                          Uploading images ({uploadProgress}%)...
                        </span>
                      )}
                    </div>

                    {/* Image Previews & Ordering */}
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pt-2">
                      {formData.images.map((imgUrl: string, idx: number) => (
                        <div
                          key={idx}
                          className={`relative group rounded-xl overflow-hidden border-2 bg-gray-50 aspect-square ${
                            idx === 0 ? 'border-brand-600 ring-2 ring-brand-500/20' : 'border-gray-200'
                          }`}
                        >
                          <Image src={imgUrl} alt="Thumbnail preview" fill className="object-contain p-1" />
                          {idx === 0 && (
                            <span className="absolute top-1 left-1 bg-brand-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                              Main
                            </span>
                          )}
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5">
                            {idx !== 0 && (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryImage(idx)}
                                className="p-1 bg-white text-navy-950 rounded text-[10px] font-bold"
                                title="Set as Main Thumbnail"
                              >
                                Set Main
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx)}
                              className="p-1 bg-red-600 text-white rounded"
                              title="Remove Image"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Form Action Buttons */}
              {saveError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-gray-100 flex-shrink-0">
                <span className="text-[11px] text-gray-400 hidden sm:inline">
                  All changes sync to Supabase &amp; storefront instantly
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingProduct}
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow-lg transition flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {savingProduct
                        ? 'Saving...'
                        : editingProduct
                        ? 'Save Product Changes'
                        : 'Create Product'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Default Shipping Settings Modal */}
      {isShippingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-gray-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-brand-600" />
                <h2 className="text-base font-black text-navy-950">Default Store Shipping Rules</h2>
              </div>
              <button onClick={() => setIsShippingModalOpen(false)} className="p-1.5 text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGlobalShippingModal} className="space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
                <div>
                  <span className="text-xs font-black text-navy-950 block">Enable Shipping Charges</span>
                  <span className="text-[11px] text-gray-500">Turn OFF for store-wide Free Shipping</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setShippingSettings({
                      ...shippingSettings,
                      shippingEnabled: !shippingSettings.shippingEnabled,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition border ${
                    shippingSettings.shippingEnabled
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-gray-200 text-gray-700 border-gray-300'
                  }`}
                >
                  {shippingSettings.shippingEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Default Shipping Charge (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!shippingSettings.shippingEnabled}
                  value={shippingSettings.defaultShippingCharge}
                  onChange={(e) =>
                    setShippingSettings({
                      ...shippingSettings,
                      defaultShippingCharge: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-black text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-50"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {[0, 50, 100, 150].map((v) => (
                    <button
                      key={v}
                      type="button"
                      disabled={!shippingSettings.shippingEnabled}
                      onClick={() => setShippingSettings({ ...shippingSettings, defaultShippingCharge: v })}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                        shippingSettings.defaultShippingCharge === v
                          ? 'bg-navy-950 text-white border-navy-950'
                          : 'bg-white text-gray-600 border-gray-200'
                      }`}
                    >
                      {v === 0 ? 'Free (₹0)' : `₹${v}`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700">
                    Charge Shipping Below Order Amount (₹)
                  </label>
                  <button
                    type="button"
                    disabled={!shippingSettings.shippingEnabled}
                    onClick={() =>
                      setShippingSettings({
                        ...shippingSettings,
                        freeShippingThreshold: shippingSettings.freeShippingThreshold === 0 ? 500 : 0,
                      })
                    }
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                      shippingSettings.freeShippingThreshold === 0
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-gray-100 text-gray-600 border-gray-300'
                    }`}
                  >
                    {shippingSettings.freeShippingThreshold === 0 ? '✓ Always Charge' : 'Always Charge'}
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  disabled={!shippingSettings.shippingEnabled}
                  value={shippingSettings.freeShippingThreshold}
                  onChange={(e) =>
                    setShippingSettings({
                      ...shippingSettings,
                      freeShippingThreshold: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-black text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-50"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  {shippingSettings.freeShippingThreshold > 0
                    ? `Orders below ₹${shippingSettings.freeShippingThreshold} pay ₹${shippingSettings.defaultShippingCharge}. Orders ≥ ₹${shippingSettings.freeShippingThreshold} ship FREE.`
                    : `All orders pay ₹${shippingSettings.defaultShippingCharge} unless overridden per product.`}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsShippingModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGlobalShipping}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingGlobalShipping ? 'Saving...' : 'Save Shipping Rules'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 border border-gray-200 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-navy-950">Confirm Deletion</h3>
              <p className="text-xs text-gray-500">
                Are you sure you want to delete <strong className="text-gray-900">{deleteCandidate.name}</strong>?
                This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setDeleteCandidate(null)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
