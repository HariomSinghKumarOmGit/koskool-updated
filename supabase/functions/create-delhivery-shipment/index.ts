import {
  corsHeaders,
  getDelhiveryBaseUrl,
  getDelhiveryConfigFromDb,
  getDelhiveryToken,
  getSupabaseAdminClient,
  jsonResponse,
  requireAdminUser,
  sanitizePhone10,
} from '../_shared/delhivery.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const authCheck = await requireAdminUser(req, supabaseAdmin);
    if (!authCheck.ok) {
      return jsonResponse({ success: false, error: authCheck.error }, authCheck.status);
    }

    const body = await req.json().catch(() => ({}));
    const orderId = String(body?.orderId || '').trim();
    const orderNumber = String(body?.orderNumber || '').trim();
    if (!orderId && !orderNumber) {
      return jsonResponse({ success: false, error: 'Provide orderId or orderNumber.' }, 400);
    }

    const orderQuery = supabaseAdmin.from('orders').select('*');
    const { data: order, error: orderErr } = orderId
      ? await orderQuery.eq('id', orderId).maybeSingle()
      : await orderQuery.ilike('order_number', orderNumber).maybeSingle();

    if (orderErr || !order) {
      return jsonResponse({ success: false, error: 'Order not found in Supabase.' }, 404);
    }

    // Duplicate shipment guard
    const existingAwb = order.awb_number || order.tracking_id;
    if (existingAwb && order.status !== 'Cancelled' && order.shipment_status !== 'Cancelled') {
      return jsonResponse(
        {
          success: false,
          error: `Duplicate shipment prevented: Order ${order.order_number} already has AWB ${existingAwb}.`,
        },
        409
      );
    }

    const cleanPin = String(order.pincode || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(cleanPin)) {
      return jsonResponse(
        { success: false, error: `Invalid destination PIN code "${order.pincode}".` },
        400
      );
    }

    const cfg = await getDelhiveryConfigFromDb(supabaseAdmin);
    const token = getDelhiveryToken();
    const baseUrl = getDelhiveryBaseUrl(cfg.environment);

    const items = Array.isArray(order.items) ? order.items : [];
    const totalQty = items.reduce((sum: number, it: any) => sum + (Number(it?.quantity) || 1), 0) || 1;
    const productsDesc =
      items.map((it: any) => `${it?.name || 'Item'} (${it?.selectedSize || 'Std'}) x${it?.quantity || 1}`).join(', ').slice(0, 200) ||
      'KOSKOOL School Footwear';

    const isCod = String(order.payment_method || '').toLowerCase() === 'cod';
    const paymentMode = isCod ? 'COD' : 'Pre-paid';
    const codAmount = isCod ? Math.max(0, Number(order.total_amount || 0)) : 0;
    const weightGrams = Math.max(
      100,
      Math.round(Number(body?.weightGrams) || cfg.defaultWeightGrams || 600)
    );
    const shippingMode = (body?.shippingMode || cfg.shippingMode) === 'S' ? 'Surface' : 'Express';
    const pickupName = String(body?.pickupLocation || cfg.pickupLocation).trim();

    const cmuPayload = {
      shipments: [
        {
          name: order.customer_name || 'Customer',
          add: order.delivery_address || 'Delivery Address',
          pin: cleanPin,
          city: order.city || 'Delhi',
          state: order.state || 'Delhi',
          country: 'India',
          phone: sanitizePhone10(order.customer_phone),
          order: order.order_number,
          payment_mode: paymentMode,
          return_pin: cfg.originPin,
          return_city: cfg.originCity,
          return_phone: sanitizePhone10(cfg.originPhone),
          return_add: cfg.originAddress,
          return_state: cfg.originState,
          return_country: 'India',
          products_desc: productsDesc,
          hsn_code: '6402',
          cod_amount: codAmount,
          order_date: new Date(order.created_at || Date.now()).toISOString().slice(0, 19).replace('T', ' '),
          total_amount: Math.max(0, Number(order.total_amount || 0)),
          seller_add: cfg.originAddress,
          seller_name: cfg.sellerName,
          seller_inv: order.order_number,
          quantity: String(totalQty),
          waybill: '',
          shipment_width: '25',
          shipment_height: '12',
          shipment_length: '32',
          weight: String(weightGrams),
          shipping_mode: shippingMode,
          address_type: 'home',
        },
      ],
      pickup_location: {
        name: pickupName,
      },
    };

    const formBody = new URLSearchParams({
      format: 'json',
      data: JSON.stringify(cmuPayload),
    }).toString();

    const resp = await fetch(`${baseUrl}/api/cmu/create.json`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody,
    });

    const data = await resp.json().catch(() => ({}));
    const pkg = Array.isArray(data?.packages) ? data.packages[0] : undefined;
    const ok = resp.ok && Boolean(data?.success) && (!pkg || String(pkg?.status || '').toLowerCase() === 'success');

    console.log('[create-delhivery-shipment]', {
      orderNumber: order.order_number,
      httpStatus: resp.status,
      success: ok,
      uploadWbn: data?.upload_wbn || null,
      waybill: pkg?.waybill || null,
      rmk: data?.rmk || null,
    });

    if (!ok || !pkg?.waybill) {
      const errMsg =
        (Array.isArray(pkg?.remarks) ? pkg.remarks.join('; ') : pkg?.remarks) ||
        data?.rmk ||
        'Delhivery rejected shipment creation.';
      return jsonResponse({ success: false, error: String(errMsg), details: { rmk: data?.rmk } }, 422);
    }

    const awb = String(pkg.waybill);
    const trackingUrl = `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`;
    const nowIso = new Date().toISOString();
    const note = `Manifested with Delhivery One (${shippingMode}). AWB: ${awb}`;

    // Update order record WITHOUT touching payment_status
    const { error: updErr } = await supabaseAdmin
      .from('orders')
      .update({
        status: 'Ready to Ship',
        courier_name: 'Delhivery One',
        tracking_id: awb,
        tracking_notes: note,
        delivery_provider: 'Delhivery One',
        shipment_id: data?.upload_wbn ? String(data.upload_wbn) : awb,
        awb_number: awb,
        shipment_status: 'Manifested',
        tracking_url: trackingUrl,
        updated_at: nowIso,
      })
      .eq('id', order.id);

    if (updErr) {
      // Fallback if migration columns aren't added yet
      await supabaseAdmin
        .from('orders')
        .update({
          status: 'Ready to Ship',
          courier_name: 'Delhivery One',
          tracking_id: awb,
          tracking_notes: note,
          updated_at: nowIso,
        })
        .eq('id', order.id);
    }

    await supabaseAdmin.from('order_tracking_updates').insert([
      {
        order_id: order.id,
        status: 'Ready to Ship',
        courier_name: 'Delhivery One',
        tracking_id: awb,
        notes: note,
        update_time: nowIso,
      },
    ]);

    try {
      await supabaseAdmin.from('shipment_tracking_history').insert([
        {
          order_id: order.id,
          awb_number: awb,
          delivery_provider: 'Delhivery One',
          status: 'Ready to Ship',
          raw_status: 'Manifested',
          status_location: cfg.originCity,
          instructions: note,
          event_time: nowIso,
        },
      ]);
    } catch {
      // ignore if migration not yet applied
    }

    return jsonResponse({
      success: true,
      data: {
        waybill: awb,
        shipmentId: data?.upload_wbn || awb,
        trackingUrl,
        status: 'Ready to Ship',
        shipmentStatus: 'Manifested',
      },
    });
  } catch (err: any) {
    console.error('[create-delhivery-shipment] error:', err?.message);
    return jsonResponse({ success: false, error: err?.message || 'Internal error' }, 500);
  }
});
