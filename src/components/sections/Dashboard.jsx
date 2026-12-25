import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  X,
  FileText,
  ExternalLink,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import InvoiceModal from '../modals/InvoiceModal';
import ArticleModal from '../modals/ArticleModal';

const EMPTY_PRODUCT_FORM = {
  title: '',
  category: 'Web Development',
  price: '',
  badge: '',
  description: '',
  featuresText: '',
  sort_order: 10,
  is_active: true,
};

const ORDER_STATUSES = ['pending', 'paid', 'processing', 'completed', 'cancelled'];
const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'];
const INSIGHT_CATEGORIES = ['guide', 'visa', 'cost', 'news', 'opportunity'];

const EMPTY_INSIGHT_FORM = {
  title: '',
  slug: '',
  category: 'guide',
  summary: '',
  content: '',
  external_url: '',
  is_published: true,
};

const slugifyTitle = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const ORDER_STATUS_BADGES = {
  pending: 'bg-amber-50 text-amber-700 border border-amber-200',
  paid: 'bg-blue-50 text-blue-700 border border-blue-200',
  processing: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  completed: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border border-red-200',
};

const PAYMENT_STATUS_BADGES = {
  unpaid: 'bg-amber-50 text-amber-700',
  paid: 'bg-emerald-50 text-emerald-700',
  refunded: 'bg-slate-100 text-slate-700',
};

const PREFERRED_INSIGHT_CATEGORIES = new Set(['opportunity', 'visa', 'news']);

const INSIGHT_BADGE_STYLES = {
  guide: 'bg-blue-50 text-blue-700 border border-blue-200',
  visa: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  cost: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  news: 'bg-amber-50 text-amber-700 border border-amber-200',
  opportunity: 'bg-cyan-50 text-cyan-800 border border-cyan-200',
};

const getSafeHttpUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
};

const formatItemsSummary = (items) => {
  if (!Array.isArray(items) || items.length === 0) return 'No items listed';
  const labels = items.map((item, idx) => {
    const title = item?.title || item?.name || `Item #${idx + 1}`;
    const qty = Number(item?.quantity || 1);
    return qty > 1 ? `${title} × ${qty}` : title;
  });
  return labels.join(', ');
};

export default function Dashboard({ session }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleSelection, setRoleSelection] = useState('student');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [orders, setOrders] = useState([]);
  const [latestOpportunities, setLatestOpportunities] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);

  // RBAC Product Management State (instructor / admin)
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [productFeedback, setProductFeedback] = useState({ type: '', text: '' });
  const [savingProduct, setSavingProduct] = useState(false);

  // Admin Order Fulfillment & Invoicing State
  const [adminOrders, setAdminOrders] = useState([]);
  const [adminOrdersLoading, setAdminOrdersLoading] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderEdits, setOrderEdits] = useState({});
  const [orderFeedback, setOrderFeedback] = useState({ type: '', text: '' });
  const [savingOrderId, setSavingOrderId] = useState(null);
  const [buyerEmails, setBuyerEmails] = useState({});
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Admin Insights Manager State
  const [adminInsights, setAdminInsights] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [showInsightForm, setShowInsightForm] = useState(false);
  const [editingInsightId, setEditingInsightId] = useState(null);
  const [insightSlugTouched, setInsightSlugTouched] = useState(false);
  const [insightForm, setInsightForm] = useState(EMPTY_INSIGHT_FORM);
  const [insightFeedback, setInsightFeedback] = useState({ type: '', text: '' });
  const [savingInsight, setSavingInsight] = useState(false);

  const canManageProducts = profile?.role === 'instructor' || profile?.role === 'admin';
  const isAdmin = profile?.role === 'admin';

  const fetchManagedProducts = useCallback(async () => {
    setProductsLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (!error && data) {
      setProducts(data);
    }
    setProductsLoading(false);
  }, []);

  const fetchAdminOrders = useCallback(async () => {
    setAdminOrdersLoading(true);
    const { data: allOrders, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && allOrders) {
      setAdminOrders(allOrders);
      const nextEdits = {};
      allOrders.forEach((o) => {
        nextEdits[o.id] = {
          status: o.status || 'pending',
          payment_status: o.payment_status || 'unpaid',
          fulfillment_notes: o.fulfillment_notes || '',
          tracking_url: o.tracking_url || '',
        };
      });
      setOrderEdits(nextEdits);
    }

    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, email');

    if (profilesData) {
      const map = {};
      profilesData.forEach((p) => {
        map[p.id] = p.email;
      });
      setBuyerEmails(map);
    }
    setAdminOrdersLoading(false);
  }, []);

  const fetchAdminInsights = useCallback(async () => {
    setInsightsLoading(true);
    const { data, error } = await supabase
      .from('insights')
      .select('id, slug, category, title, summary, content, external_url, is_published, published_at')
      .order('published_at', { ascending: false })
      .order('id', { ascending: true });

    if (!error && data) {
      setAdminInsights(data);
    }
    setInsightsLoading(false);
  }, []);

  const fetchLatestOpportunities = useCallback(async () => {
    const { data, error } = await supabase
      .from('insights')
      .select('id, slug, category, title, summary, content, external_url, is_published, published_at')
      .eq('is_published', true)
      .order('published_at', { ascending: false })
      .order('id', { ascending: true });

    if (!error && Array.isArray(data)) {
      const preferred = data.filter((item) =>
        PREFERRED_INSIGHT_CATEGORIES.has((item.category || '').trim().toLowerCase())
      );
      const others = data.filter(
        (item) => !PREFERRED_INSIGHT_CATEGORIES.has((item.category || '').trim().toLowerCase())
      );
      setLatestOpportunities([...preferred, ...others].slice(0, 3));
    } else {
      setLatestOpportunities([]);
    }
  }, []);

  const fetchProfileAndOrders = useCallback(
    async (userId) => {
      setProfileLoading(true);
      try {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        const resolvedRole =
          !profileError && profileData?.role
            ? String(profileData.role).trim().toLowerCase()
            : 'customer';

        const safeProfile =
          !profileError && profileData
            ? { ...profileData, role: resolvedRole }
            : { id: userId, role: 'customer' };

        setProfile(safeProfile);

        if (resolvedRole === 'instructor' || resolvedRole === 'admin') {
          fetchManagedProducts();
        }
        if (resolvedRole === 'admin') {
          fetchAdminOrders();
          fetchAdminInsights();
        }
      } catch {
        setProfile({ id: userId, role: 'customer' });
      } finally {
        setProfileLoading(false);
      }

      try {
        const { data: ordersData } = await supabase
          .from('orders')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        setOrders(Array.isArray(ordersData) ? ordersData : []);
      } catch {
        setOrders([]);
      }
    },
    [fetchManagedProducts, fetchAdminOrders, fetchAdminInsights]
  );

  useEffect(() => {
    if (session?.user) {
      fetchProfileAndOrders(session.user.id);
      fetchLatestOpportunities();
      window.addEventListener('insights-updated', fetchLatestOpportunities);
      return () => window.removeEventListener('insights-updated', fetchLatestOpportunities);
    }

    setProfile(null);
    setProfileLoading(false);
    setOrders([]);
    setProducts([]);
    setAdminOrders([]);
    setOrderEdits({});
    setBuyerEmails({});
    setAdminInsights([]);
    setLatestOpportunities([]);
    return undefined;
  }, [session, fetchProfileAndOrders, fetchLatestOpportunities]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setMessageType('');

    if (isForgotPassword) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/#reset-password`,
      });
      if (error) {
        setMessageType('error');
        setMessage(error.message);
      } else {
        setMessageType('success');
        setMessage('Password reset link sent! Check your email inbox (and spam folder) to set a new password.');
      }
      setLoading(false);
      return;
    }

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { role: roleSelection } },
      });
      setMessageType(error ? 'error' : 'success');
      setMessage(error ? error.message : 'Account created! Check your email or sign in.');
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setMessageType('error');
        setMessage(error.message);
      }
    }
    setLoading(false);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  const openCreateForm = () => {
    setEditingProductId(null);
    setProductForm({
      ...EMPTY_PRODUCT_FORM,
      sort_order: products.length + 1,
    });
    setProductFeedback({ type: '', text: '' });
    setShowProductForm(true);
  };

  const openEditForm = (product) => {
    setEditingProductId(product.id);
    setProductForm({
      title: product.title || '',
      category: product.category || 'Web Development',
      price: String(product.price ?? ''),
      badge: product.badge || '',
      description: product.description || '',
      featuresText: Array.isArray(product.features) ? product.features.join('\n') : '',
      sort_order: product.sort_order ?? 0,
      is_active: Boolean(product.is_active),
    });
    setProductFeedback({ type: '', text: '' });
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSavingProduct(true);
    setProductFeedback({ type: '', text: '' });

    const parsedFeatures = productForm.featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const payload = {
      title: productForm.title.trim(),
      category: productForm.category.trim() || 'Web Development',
      price: Number(productForm.price),
      badge: productForm.badge.trim() || null,
      description: productForm.description.trim() || null,
      features: parsedFeatures,
      sort_order: Number(productForm.sort_order) || 0,
      is_active: Boolean(productForm.is_active),
    };

    let error;
    if (editingProductId) {
      ({ error } = await supabase
        .from('products')
        .update(payload)
        .eq('id', editingProductId));
    } else {
      ({ error } = await supabase.from('products').insert({
        ...payload,
        created_by: session.user.id,
      }));
    }

    if (error) {
      setProductFeedback({ type: 'error', text: error.message });
    } else {
      setProductFeedback({
        type: 'success',
        text: editingProductId ? 'Product updated.' : 'Product published to catalog.',
      });
      setShowProductForm(false);
      setEditingProductId(null);
      await fetchManagedProducts();
      window.dispatchEvent(new Event('products-updated'));
    }
    setSavingProduct(false);
  };

  const handleToggleProductActive = async (product) => {
    setProductFeedback({ type: '', text: '' });
    const { error } = await supabase
      .from('products')
      .update({ is_active: !product.is_active })
      .eq('id', product.id);

    if (error) {
      setProductFeedback({ type: 'error', text: error.message });
    } else {
      await fetchManagedProducts();
      window.dispatchEvent(new Event('products-updated'));
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!isAdmin) return;
    if (!window.confirm(`Permanently delete "${product.title}"?`)) return;

    setProductFeedback({ type: '', text: '' });
    const { error } = await supabase.from('products').delete().eq('id', product.id);

    if (error) {
      setProductFeedback({ type: 'error', text: error.message });
    } else {
      setProductFeedback({ type: 'success', text: `"${product.title}" deleted.` });
      await fetchManagedProducts();
      window.dispatchEvent(new Event('products-updated'));
    }
  };

  const handleOrderEditChange = (orderId, field, value) => {
    setOrderEdits((prev) => ({
      ...prev,
      [orderId]: {
        ...(prev[orderId] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveOrder = async (orderId) => {
    if (!isAdmin) return;
    const draft = orderEdits[orderId];
    if (!draft) return;

    setSavingOrderId(orderId);
    setOrderFeedback({ type: '', text: '' });

    const { error } = await supabase
      .from('orders')
      .update({
        status: draft.status,
        payment_status: draft.payment_status,
        fulfillment_notes: draft.fulfillment_notes.trim() || null,
        tracking_url: draft.tracking_url.trim() || null,
      })
      .eq('id', orderId);

    if (error) {
      setOrderFeedback({ type: 'error', text: error.message });
    } else {
      setOrderFeedback({ type: 'success', text: `Order #${orderId.slice(0, 8)} updated.` });
      await fetchAdminOrders();
      if (session?.user) {
        const { data: ownOrders } = await supabase
          .from('orders')
          .select('*')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false });
        if (ownOrders) setOrders(ownOrders);
      }
    }
    setSavingOrderId(null);
  };

  const openCreateInsightForm = () => {
    setEditingInsightId(null);
    setInsightSlugTouched(false);
    setInsightForm(EMPTY_INSIGHT_FORM);
    setInsightFeedback({ type: '', text: '' });
    setShowInsightForm(true);
  };

  const openEditInsightForm = (insight) => {
    setEditingInsightId(insight.id);
    setInsightSlugTouched(true);
    setInsightForm({
      title: insight.title || '',
      slug: insight.slug || '',
      category: (insight.category || 'guide').toLowerCase(),
      summary: insight.summary || '',
      content: insight.content || '',
      external_url: insight.external_url || '',
      is_published: Boolean(insight.is_published),
    });
    setInsightFeedback({ type: '', text: '' });
    setShowInsightForm(true);
  };

  const handleSaveInsight = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingInsight(true);
    setInsightFeedback({ type: '', text: '' });

    const existing = editingInsightId
      ? adminInsights.find((item) => item.id === editingInsightId)
      : null;

    const payload = {
      title: insightForm.title.trim(),
      slug: (insightForm.slug || slugifyTitle(insightForm.title)).trim(),
      category: insightForm.category.trim().toLowerCase() || 'guide',
      summary: insightForm.summary.trim() || null,
      content: insightForm.content.trim() || null,
      external_url: insightForm.external_url.trim() || null,
      is_published: Boolean(insightForm.is_published),
    };

    if (payload.is_published && !existing?.published_at) {
      payload.published_at = new Date().toISOString();
    }

    let error;
    if (editingInsightId) {
      ({ error } = await supabase
        .from('insights')
        .update(payload)
        .eq('id', editingInsightId));
    } else {
      ({ error } = await supabase.from('insights').insert(payload));
    }

    if (error) {
      setInsightFeedback({ type: 'error', text: error.message });
    } else {
      setInsightFeedback({
        type: 'success',
        text: editingInsightId ? 'Insight updated.' : 'Insight created.',
      });
      setShowInsightForm(false);
      setEditingInsightId(null);
      await fetchAdminInsights();
      window.dispatchEvent(new Event('insights-updated'));
    }
    setSavingInsight(false);
  };

  const handleToggleInsightPublished = async (insight) => {
    if (!isAdmin) return;
    setInsightFeedback({ type: '', text: '' });
    const nextPublished = !insight.is_published;
    const updatePayload = { is_published: nextPublished };
    if (nextPublished && !insight.published_at) {
      updatePayload.published_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('insights')
      .update(updatePayload)
      .eq('id', insight.id);

    if (error) {
      setInsightFeedback({ type: 'error', text: error.message });
    } else {
      await fetchAdminInsights();
      window.dispatchEvent(new Event('insights-updated'));
    }
  };

  const handleDeleteInsight = async (insight) => {
    if (!isAdmin) return;
    if (!window.confirm(`Permanently delete "${insight.title}"?`)) return;

    setInsightFeedback({ type: '', text: '' });
    const { error } = await supabase.from('insights').delete().eq('id', insight.id);

    if (error) {
      setInsightFeedback({ type: 'error', text: error.message });
    } else {
      setInsightFeedback({ type: 'success', text: `"${insight.title}" deleted.` });
      await fetchAdminInsights();
      window.dispatchEvent(new Event('insights-updated'));
    }
  };

  const filteredAdminOrders =
    orderStatusFilter === 'all'
      ? adminOrders
      : adminOrders.filter((o) => (o.status || 'pending') === orderStatusFilter);

  if (!session) {
    return (
      <section id="portal-auth" className="max-w-md mx-auto my-12 bg-white p-8 rounded-xl shadow-md border border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {isForgotPassword
            ? 'Reset Password'
            : isSignUp
              ? 'Create Portal Account'
              : 'Portal Sign In'}
        </h2>
        <p className="text-sm text-gray-500 mb-6">
          {isForgotPassword
            ? 'Enter your email address and we will send you a password reset link.'
            : 'Access your student courses, instructor blueprints, or admin controls.'}
        </p>

        <form onSubmit={handleAuth} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          {!isForgotPassword && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-gray-700">Password</label>
                {!isSignUp && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setMessage('');
                      setMessageType('');
                    }}
                    className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          )}

          {isSignUp && !isForgotPassword && (
            <div>
              <label className="block text-sm font-medium text-gray-700">Account Role</label>
              <select
                value={roleSelection}
                onChange={(e) => setRoleSelection(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
              >
                <option value="student">Student</option>
                <option value="instructor">Instructor / Author</option>
              </select>
            </div>
          )}

          {message && (
            <p
              className={`text-sm font-medium ${
                messageType === 'error'
                  ? 'text-red-600'
                  : messageType === 'success'
                    ? 'text-emerald-700'
                    : 'text-indigo-600'
              }`}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg transition-colors cursor-pointer"
          >
            {loading
              ? 'Processing...'
              : isForgotPassword
                ? 'Send Reset Link'
                : isSignUp
                  ? 'Sign Up'
                  : 'Sign In'}
          </button>
        </form>

        {isForgotPassword ? (
          <button
            type="button"
            onClick={() => {
              setIsForgotPassword(false);
              setMessage('');
              setMessageType('');
            }}
            className="mt-4 w-full text-center text-sm text-indigo-600 hover:underline cursor-pointer"
          >
            Back to Sign In
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setMessage('');
              setMessageType('');
            }}
            className="mt-4 w-full text-center text-sm text-indigo-600 hover:underline cursor-pointer"
          >
            {isSignUp ? 'Already have an account? Sign In' : 'Need an account? Register'}
          </button>
        )}
      </section>
    );
  }

  const rawRole = (profile?.role || '').trim().toLowerCase();
  const roleLabel = profileLoading
    ? 'Loading...'
    : rawRole === 'admin'
      ? 'ADMIN'
      : rawRole === 'instructor'
        ? 'INSTRUCTOR'
        : 'CUSTOMER';

  const activeOrdersCount = orders.filter((o) => {
    const statusKey = (o.status || 'pending').toLowerCase();
    return statusKey === 'pending' || statusKey === 'paid' || statusKey === 'processing';
  }).length;
  const pendingPaymentCount = orders.filter((o) => {
    const statusKey = (o.status || 'pending').toLowerCase();
    const paymentKey = (o.payment_status || 'unpaid').toLowerCase();
    return statusKey !== 'cancelled' && paymentKey === 'unpaid';
  }).length;
  const completedOrdersCount = orders.filter(
    (o) => (o.status || 'pending').toLowerCase() === 'completed'
  ).length;

  return (
    <section id="dashboard" className="max-w-7xl mx-auto px-4 py-10">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span
            className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded ${
              roleLabel === 'ADMIN'
                ? 'bg-amber-100 text-amber-800'
                : roleLabel === 'INSTRUCTOR'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-blue-50 text-blue-900'
            }`}
          >
            Role: {roleLabel}
          </span>
          <h2 className="text-xl font-bold text-gray-900 mt-2">{session.user.email}</h2>
        </div>
        <button
          onClick={handleSignOut}
          className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          Sign Out
        </button>
      </div>

      {/* Role-Specific Banners */}
      {profile?.role === 'instructor' && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-6 mb-8">
          <h3 className="text-lg font-bold text-indigo-900">Instructor Studio</h3>
          <p className="text-sm text-indigo-700 mt-1">
            You have instructor permissions to create, update, and publish offerings in the live catalog.
          </p>
        </div>
      )}

      {profile?.role === 'admin' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 mb-8">
          <h3 className="text-lg font-bold text-amber-900">Administrator Console</h3>
          <p className="text-sm text-amber-700 mt-1">
            Full catalog management (create, edit, archive, and permanent delete) active via PostgreSQL RLS.
          </p>
        </div>
      )}

      {/* RBAC Dynamic Product Catalog Manager */}
      {canManageProducts && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Product & Offering Catalog</h3>
              <p className="text-sm text-gray-500">
                Changes sync immediately to the public storefront via Supabase RLS.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Product
            </button>
          </div>

          {productFeedback.text && (
            <div
              className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium ${
                productFeedback.type === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {productFeedback.text}
            </div>
          )}

          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="mb-8 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <h4 className="font-bold text-slate-900">
                  {editingProductId ? 'Edit Catalog Item' : 'Add Catalog Item'}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.title}
                    onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                    placeholder="e.g., AWS Solutions Architect Bootcamp"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  >
                    <option value="Web Development">Web Development</option>
                    <option value="Cloud Certifications">Cloud Certifications</option>
                    <option value="DevOps & IaC">DevOps & IaC</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Price (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    placeholder="1500.00"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Badge (Optional)
                  </label>
                  <input
                    type="text"
                    value={productForm.badge}
                    onChange={(e) => setProductForm({ ...productForm, badge: e.target.value })}
                    placeholder="e.g., Most Popular"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={productForm.sort_order}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sort_order: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productForm.is_active}
                      onChange={(e) =>
                        setProductForm({ ...productForm, is_active: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    Visible on public storefront
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm({ ...productForm, description: e.target.value })
                  }
                  placeholder="Brief summary of deliverables..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Included Features (One per line)
                </label>
                <textarea
                  rows={3}
                  value={productForm.featuresText}
                  onChange={(e) =>
                    setProductForm({ ...productForm, featuresText: e.target.value })
                  }
                  placeholder={'Responsive React / Tailwind UI\nSupabase Auth & RLS\nCI/CD Automated Deployment'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : editingProductId ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          )}

          {productsLoading ? (
            <p className="text-sm text-gray-500">Loading catalog items...</p>
          ) : products.length === 0 ? (
            <p className="text-sm text-gray-500">No products found in Supabase yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <th className="py-3 pr-4">Product</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 pl-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {products.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-gray-900">{item.title}</div>
                        {item.badge && (
                          <span className="inline-block mt-0.5 text-[11px] font-medium text-blue-900 bg-blue-50 px-2 py-0.5 rounded">
                            {item.badge}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">{item.category}</td>
                      <td className="py-3.5 px-4 font-semibold text-gray-900">
                        ${Number(item.price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold ${
                            item.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {item.is_active ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            title="Edit product"
                            className="p-1.5 text-gray-600 hover:text-blue-900 rounded hover:bg-blue-50 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProductActive(item)}
                            title={item.is_active ? 'Hide from storefront' : 'Publish to storefront'}
                            className="p-1.5 text-gray-600 hover:text-amber-700 rounded hover:bg-amber-50 cursor-pointer"
                          >
                            {item.is_active ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(item)}
                              title="Delete permanently (Admin only)"
                              className="p-1.5 text-gray-600 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Admin Order Fulfillment Queue */}
      {isAdmin && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Order Fulfillment Queue</h3>
              <p className="text-sm text-gray-500">
                Manage order status, payment verification, tracking links, and invoices.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['all', ...ORDER_STATUSES].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderStatusFilter(st)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    orderStatusFilter === st
                      ? 'bg-blue-900 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {orderFeedback.text && (
            <div
              className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium ${
                orderFeedback.type === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {orderFeedback.text}
            </div>
          )}

          {adminOrdersLoading ? (
            <p className="text-sm text-gray-500">Loading orders...</p>
          ) : filteredAdminOrders.length === 0 ? (
            <p className="text-sm text-gray-500">No orders match this filter.</p>
          ) : (
            <div className="space-y-4">
              {filteredAdminOrders.map((order) => {
                const draft = orderEdits[order.id] || {
                  status: order.status || 'pending',
                  payment_status: order.payment_status || 'unpaid',
                  fulfillment_notes: order.fulfillment_notes || '',
                  tracking_url: order.tracking_url || '',
                };
                const buyerEmail = buyerEmails[order.user_id] || 'Unknown buyer';
                return (
                  <div
                    key={order.id}
                    className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <div>
                        <p className="text-sm font-bold text-gray-900">
                          {order.invoice_number || `Order #${order.id.slice(0, 8)}`}
                          <span className="ml-2 font-normal text-gray-500">
                            • {buyerEmail}
                          </span>
                        </p>
                        <p className="text-xs text-gray-500">
                          {Array.isArray(order.items) ? order.items.length : 0} item(s) •{' '}
                          {new Date(order.created_at).toLocaleDateString()} • Total:{' '}
                          <span className="font-semibold text-gray-800">
                            ${Number(order.total_amount).toFixed(2)}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice({ order, buyerEmail })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-blue-900/20 bg-white hover:bg-blue-50 text-blue-900 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Invoice
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Fulfillment Status
                        </label>
                        <select
                          value={draft.status}
                          onChange={(e) => handleOrderEditChange(order.id, 'status', e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs capitalize"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Payment
                        </label>
                        <select
                          value={draft.payment_status}
                          onChange={(e) =>
                            handleOrderEditChange(order.id, 'payment_status', e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs capitalize"
                        >
                          {PAYMENT_STATUSES.map((ps) => (
                            <option key={ps} value={ps}>
                              {ps}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Tracking / Delivery URL
                        </label>
                        <input
                          type="url"
                          value={draft.tracking_url}
                          onChange={(e) =>
                            handleOrderEditChange(order.id, 'tracking_url', e.target.value)
                          }
                          placeholder="https://..."
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Fulfillment Notes
                        </label>
                        <input
                          type="text"
                          value={draft.fulfillment_notes}
                          onChange={(e) =>
                            handleOrderEditChange(order.id, 'fulfillment_notes', e.target.value)
                          }
                          placeholder="Access link sent..."
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingOrderId === order.id}
                        onClick={() => handleSaveOrder(order.id)}
                        className="px-4 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {savingOrderId === order.id ? 'Saving...' : 'Save Order Update'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Admin Insights Manager */}
      {isAdmin && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Insights Manager</h3>
              <p className="text-sm text-gray-500">
                Publish guides, visa checklists, cost breakdowns, news, and opportunities.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateInsightForm}
              className="inline-flex items-center gap-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Insight
            </button>
          </div>

          {insightFeedback.text && (
            <div
              className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium ${
                insightFeedback.type === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {insightFeedback.text}
            </div>
          )}

          {showInsightForm && (
            <form
              onSubmit={handleSaveInsight}
              className="mb-6 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <h4 className="font-bold text-slate-900">
                  {editingInsightId ? 'Edit Insight' : 'Create Insight'}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowInsightForm(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={insightForm.title}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setInsightForm((prev) => ({
                        ...prev,
                        title: nextTitle,
                        slug: insightSlugTouched ? prev.slug : slugifyTitle(nextTitle),
                      }));
                    }}
                    placeholder="e.g., X1 Visa Checklist"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={insightForm.slug}
                    onChange={(e) => {
                      setInsightSlugTouched(true);
                      setInsightForm({ ...insightForm, slug: e.target.value });
                    }}
                    placeholder="x1-visa-checklist"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={insightForm.category}
                    onChange={(e) => setInsightForm({ ...insightForm, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm capitalize"
                  >
                    {INSIGHT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    External URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={insightForm.external_url}
                    onChange={(e) =>
                      setInsightForm({ ...insightForm, external_url: e.target.value })
                    }
                    placeholder="https://official-source.example"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={insightForm.is_published}
                      onChange={(e) =>
                        setInsightForm({ ...insightForm, is_published: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    Publish on public site
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Summary
                </label>
                <textarea
                  rows={2}
                  value={insightForm.summary}
                  onChange={(e) => setInsightForm({ ...insightForm, summary: e.target.value })}
                  placeholder="Short card summary shown in the Insights section..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Content (Markdown)
                </label>
                <textarea
                  rows={6}
                  value={insightForm.content}
                  onChange={(e) => setInsightForm({ ...insightForm, content: e.target.value })}
                  placeholder={'## Heading\n\nWrite article content in **Markdown**...'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowInsightForm(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInsight}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingInsight ? 'Saving...' : editingInsightId ? 'Save Changes' : 'Create Insight'}
                </button>
              </div>
            </form>
          )}

          {insightsLoading ? (
            <p className="text-sm text-gray-500">Loading insights...</p>
          ) : adminInsights.length === 0 ? (
            <p className="text-sm text-gray-500">No insights found in Supabase yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <th className="py-3 pr-4">Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Published</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 pl-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {adminInsights.map((insight) => (
                    <tr key={insight.id} className="hover:bg-gray-50">
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-gray-900">{insight.title}</div>
                        <div className="text-xs font-mono text-gray-400">{insight.slug}</div>
                      </td>
                      <td className="py-3 px-4 capitalize text-gray-600">{insight.category}</td>
                      <td className="py-3 px-4 text-xs text-gray-500">
                        {insight.published_at
                          ? new Date(insight.published_at).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold ${
                            insight.is_published
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {insight.is_published ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditInsightForm(insight)}
                            title="Edit insight"
                            className="p-1.5 text-gray-600 hover:text-blue-900 rounded hover:bg-blue-50 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleInsightPublished(insight)}
                            title={insight.is_published ? 'Move to draft' : 'Publish insight'}
                            className="p-1.5 text-gray-600 hover:text-amber-700 rounded hover:bg-amber-50 cursor-pointer"
                          >
                            {insight.is_published ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteInsight(insight)}
                            title="Delete permanently"
                            className="p-1.5 text-gray-600 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Order History & Fulfillment Overview (All Authenticated Roles) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <div className="mb-5">
          <h3 className="text-lg font-bold text-gray-900">Your Enrolled Resources & Orders</h3>
          <p className="text-sm text-gray-500">
            Track order progress, payment status, shipments, and printable invoices.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Active Orders
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{activeOrdersCount}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-100 text-blue-900">
              <ShoppingBag className="w-5 h-5" aria-hidden />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Pending Payment
              </p>
              <p className="text-2xl font-bold text-amber-700 mt-1">{pendingPaymentCount}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-100 text-amber-700">
              <Clock className="w-5 h-5" aria-hidden />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Completed
              </p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{completedOrdersCount}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="w-5 h-5" aria-hidden />
            </div>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-blue-50/40 p-8 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-900/10 text-blue-900">
              <Sparkles className="w-6 h-6" aria-hidden />
            </div>
            <h4 className="text-lg font-bold text-slate-900">Welcome to your dashboard</h4>
            <p className="text-sm text-slate-600 max-w-md mx-auto mt-1.5">
              You don&apos;t have any orders yet. Explore our vetted global catalog or read the latest scholarship and visa updates to get started.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href="#shop"
                className="inline-flex items-center gap-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider px-5 py-3 rounded-lg transition-colors"
              >
                Browse Global Shop
                <ArrowRight className="w-4 h-4" aria-hidden />
              </a>
              <a
                href="#insights"
                className="inline-flex items-center gap-2 bg-white border border-slate-300 hover:border-blue-900 text-slate-800 hover:text-blue-900 text-xs font-bold uppercase tracking-wider px-5 py-3 rounded-lg transition-colors"
              >
                Explore Scholarships & Insights
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const statusKey = (order.status || 'pending').toLowerCase();
              const paymentKey = (order.payment_status || 'unpaid').toLowerCase();
              const invoiceLabel = order.invoice_number || `INV-${order.id.slice(0, 8).toUpperCase()}`;
              const safeTrackingUrl = getSafeHttpUrl(order.tracking_url);
              const itemsCount = Array.isArray(order.items) ? order.items.length : 0;

              return (
                <div
                  key={order.id}
                  className="border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-slate-50/70"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{invoiceLabel}</p>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                          ORDER_STATUS_BADGES[statusKey] || ORDER_STATUS_BADGES.pending
                        }`}
                      >
                        {statusKey}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                          PAYMENT_STATUS_BADGES[paymentKey] || PAYMENT_STATUS_BADGES.unpaid
                        }`}
                      >
                        {paymentKey}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-700 break-words">
                      {formatItemsSummary(order.items)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {itemsCount} item(s) • Ordered {new Date(order.created_at).toLocaleDateString()}
                    </p>
                    {order.fulfillment_notes && (
                      <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-1.5 mt-1">
                        <span className="font-semibold text-slate-800">Note: </span>
                        {order.fulfillment_notes}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <span className="text-lg font-bold text-slate-900">
                      ${Number(order.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    {safeTrackingUrl && (
                      <a
                        href={safeTrackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-blue-900/25 bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-semibold rounded-lg transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                        Track Shipment
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedInvoice({ order, buyerEmail: session.user.email })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden />
                      View / Print Invoice
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Latest Opportunities Strip */}
      {latestOpportunities.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Latest Opportunities</h3>
              <p className="text-sm text-gray-500">
                Newest published scholarship, visa, and portal updates.
              </p>
            </div>
            <a
              href="#insights"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-900 hover:underline self-start sm:self-auto"
            >
              View All Insights
              <ArrowRight className="w-3.5 h-3.5" aria-hidden />
            </a>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {latestOpportunities.map((article) => {
              const catKey = (article.category || 'guide').trim().toLowerCase();
              const catLabel = catKey.charAt(0).toUpperCase() + catKey.slice(1);
              const badgeClass =
                INSIGHT_BADGE_STYLES[catKey] ||
                'bg-slate-100 text-slate-700 border border-slate-200';
              return (
                <button
                  key={article.id}
                  type="button"
                  onClick={() => setSelectedArticle(article)}
                  className="text-left border-t-4 border-[#19C3C7] border-x border-b border-x-slate-200 border-b-slate-200 rounded-b-xl bg-slate-50 hover:bg-white p-5 flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${badgeClass}`}
                      >
                        {catLabel}
                      </span>
                      {article.published_at && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Calendar className="w-3 h-3" aria-hidden />
                          {new Date(article.published_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <h4 className="font-semibold text-slate-900 leading-snug group-hover:text-blue-900 transition-colors">
                      {article.title}
                    </h4>
                    {article.summary && (
                      <p className="text-xs text-slate-600 line-clamp-2">{article.summary}</p>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F6BFF]">
                    Read article
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" aria-hidden />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <InvoiceModal
        order={selectedInvoice?.order}
        buyerEmail={selectedInvoice?.buyerEmail}
        onClose={() => setSelectedInvoice(null)}
      />

      <ArticleModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
    </section>
  );
}
