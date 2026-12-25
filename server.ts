import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Server-side ONLY Supabase admin client (never exposed to browser)
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAdmin =
  supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

function computeAuthoritativePricing(input: {
  dailyPrice: number;
  days: number;
  deposit: number;
  deliveryMethod: 'pickup' | 'delivery';
  deliveryFee: number;
  commissionRate: number;
}) {
  const days = Math.max(1, Math.round(input.days));
  const dailyPrice = Math.max(0, Math.round(input.dailyPrice));
  const deposit = Math.max(0, Math.round(input.deposit));
  const rentSubtotal = dailyPrice * days;
  const appliedDelivery = input.deliveryMethod === 'delivery' ? Math.max(0, Math.round(input.deliveryFee)) : 0;
  // Commission applies strictly to rent only — refundable deposits are never commissioned
  const commissionAmount = Math.round(rentSubtotal * input.commissionRate);
  const ownerPayout = rentSubtotal - commissionAmount;
  const totalPayable = rentSubtotal + appliedDelivery + deposit;

  return {
    days,
    dailyPrice,
    rentSubtotal,
    deliveryFee: appliedDelivery,
    deposit,
    commissionRate: input.commissionRate,
    commissionAmount,
    ownerPayout,
    totalPayable,
  };
}

async function fetchCommissionRate(): Promise<number> {
  if (!supabaseAdmin) return 0.15;
  const { data } = await supabaseAdmin
    .from('commission_config')
    .select('default_rate')
    .eq('id', 1)
    .single();
  return data?.default_rate ? Number(data.default_rate) : 0.15;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      supabaseServerConfigured: Boolean(supabaseAdmin),
      paymentsMode: 'demo',
    });
  });

  // Server-side price & rent-only commission calculation
  app.post('/api/v1/pricing/calculate', async (req, res) => {
    try {
      const { listingId, startDate, endDate, deliveryMethod = 'pickup' } = req.body ?? {};
      if (!startDate || !endDate) {
        res.status(400).json({ error: { code: 'INVALID_DATES', message: 'startDate and endDate are required.' } });
        return;
      }
      const start = new Date(`${String(startDate)}T00:00:00`);
      const end = new Date(`${String(endDate)}T00:00:00`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        res.status(400).json({ error: { code: 'INVALID_DATE_RANGE', message: 'endDate must be after startDate.' } });
        return;
      }

      const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (days > 365) {
        res.status(400).json({ error: { code: 'INVALID_DATE_RANGE', message: 'Bookings cannot exceed 365 days.' } });
        return;
      }
      const commissionRate = await fetchCommissionRate();

      if (supabaseAdmin && listingId) {
        const { data: listing, error } = await supabaseAdmin
          .from('listings')
          .select('daily_price, deposit, delivery_available, delivery_fee, status')
          .eq('id', String(listingId))
          .single();

        if (error || !listing) {
          res.status(404).json({ error: { code: 'LISTING_NOT_FOUND', message: 'Listing not found.' } });
          return;
        }
        if (deliveryMethod === 'delivery' && !listing.delivery_available) {
          res.status(422).json({ error: { code: 'DELIVERY_UNAVAILABLE', message: 'Owner only offers pickup.' } });
          return;
        }
        const pricing = computeAuthoritativePricing({
          dailyPrice: listing.daily_price,
          days,
          deposit: listing.deposit,
          deliveryMethod: deliveryMethod === 'delivery' ? 'delivery' : 'pickup',
          deliveryFee: listing.delivery_fee,
          commissionRate,
        });
        res.json({ pricing, source: 'supabase' });
        return;
      }

      // Fallback estimate using validated request payload when Supabase is not yet linked
      const rawDaily = Number(req.body?.dailyPrice ?? 200);
      const rawDeposit = Number(req.body?.deposit ?? 1000);
      const rawDeliveryFee = Number(req.body?.deliveryFee ?? 0);
      if (
        !Number.isFinite(rawDaily) || rawDaily < 0 ||
        !Number.isFinite(rawDeposit) || rawDeposit < 0 ||
        !Number.isFinite(rawDeliveryFee) || rawDeliveryFee < 0
      ) {
        res.status(400).json({ error: { code: 'INVALID_AMOUNT', message: 'Pricing amounts must be non-negative numbers.' } });
        return;
      }
      const pricing = computeAuthoritativePricing({
        dailyPrice: rawDaily,
        days,
        deposit: rawDeposit,
        deliveryMethod: deliveryMethod === 'delivery' ? 'delivery' : 'pickup',
        deliveryFee: rawDeliveryFee,
        commissionRate,
      });
      res.json({ pricing, source: 'demo' });
    } catch {
      res.status(500).json({ error: { code: 'PRICING_ERROR', message: 'Unable to calculate pricing.' } });
    }
  });

  // Clearly labelled Demo Payment endpoint (swap this handler for Razorpay order creation later)
  app.post('/api/v1/payments/demo', (req, res) => {
    const amount = Number(req.body?.amount ?? 0);
    const method = String(req.body?.method ?? 'upi').replace(/[^a-z]/gi, '').toUpperCase().slice(0, 8) || 'UPI';
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: { code: 'INVALID_AMOUNT', message: 'Amount must be greater than ₹0.' } });
      return;
    }
    const ref = `DEMO-${method}-${Math.floor(10000 + Math.random() * 89999)}`;
    res.json({
      mode: 'demo',
      paymentStatus: 'demo_paid',
      paymentReference: ref,
      amount: Math.round(amount),
      currency: 'INR',
      note: 'Demo payment only — replace this endpoint with Razorpay Orders API in production.',
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReShare server listening on http://localhost:${PORT}`);
  });
}

void startServer();
