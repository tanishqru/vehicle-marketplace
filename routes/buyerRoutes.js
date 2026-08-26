const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const vehicleModel = require('../models/vehicleModel');
const inquiryModel = require('../models/inquiryModel');
const purchaseModel = require('../models/purchaseModel');
const upgradeLeadModel = require('../models/upgradeLeadModel');
const favoriteModel = require('../models/favoriteModel');
const emiService = require('../services/emiService');
const adEngine = require('../services/adEngine');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
const buyerOnly = [requireAuth, requireRole('buyer')];

router.post('/vehicles/:id/inquire', ...buyerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle) return res.status(404).render('errors/404', { title: 'Not found' });
  await inquiryModel.create({ vehicleId: vehicle.id, buyerId: req.user.id, message: req.body.message });
  req.session.flash = { type: 'success', message: 'Your message was sent to the seller.' };
  res.redirect(`/vehicles/${vehicle.id}`);
}));

router.get('/vehicles/:id/purchase', ...buyerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle || vehicle.status !== 'active') return res.status(404).render('errors/404', { title: 'Not found' });
  res.render('buyer/purchaseForm', { title: 'Buy this vehicle', vehicle });
}));

router.post('/vehicles/:id/purchase', ...buyerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle || vehicle.status !== 'active') return res.status(404).render('errors/404', { title: 'Not found' });

  const purchaseType = req.body.purchase_type === 'emi' ? 'emi' : 'outright';
  let purchase;

  if (purchaseType === 'outright') {
    purchase = await purchaseModel.create({
      vehicleId: vehicle.id,
      buyerId: req.user.id,
      purchaseType: 'outright',
      priceAtPurchase: vehicle.price,
    });
  } else {
    const downPaymentPct = Number(req.body.down_payment_pct) || 20;
    const tenureMonths = Number(req.body.tenure_months) || 24;
    const downPayment = Math.round(vehicle.price * (downPaymentPct / 100));
    const principal = vehicle.price - downPayment;
    const monthlyEmi = emiService.computeMonthlyEmi(principal, tenureMonths);

    purchase = await purchaseModel.create({
      vehicleId: vehicle.id,
      buyerId: req.user.id,
      purchaseType: 'emi',
      priceAtPurchase: vehicle.price,
      downPayment,
      downPaymentPct,
      tenureMonths,
      interestRateAnnual: emiService.RATE_ANNUAL,
      monthlyEmi,
      remainingMonths: tenureMonths,
      status: 'active',
    });
  }

  await vehicleModel.setStatus(vehicle.id, 'sold');
  res.render('buyer/purchaseConfirmation', { title: 'Purchase confirmed', vehicle, purchase });
}));

router.get('/garage', ...buyerOnly, asyncHandler(async (req, res) => {
  const purchases = await purchaseModel.findByBuyer(req.user.id);
  res.render('buyer/garage', { title: 'My Garage', purchases });
}));

router.post('/vehicles/:id/favorite', ...buyerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle) return res.status(404).render('errors/404', { title: 'Not found' });

  const existing = await favoriteModel.findOne(req.user.id, vehicle.id);
  if (existing) {
    await favoriteModel.remove(req.user.id, vehicle.id);
    req.session.flash = { type: 'success', message: 'Removed from your saved list.' };
  } else {
    await favoriteModel.add(req.user.id, vehicle.id, vehicle.price);
    req.session.flash = { type: 'success', message: 'Saved — we\'ll flag it here if the price drops.' };
  }
  res.redirect(`/vehicles/${vehicle.id}`);
}));

router.get('/saved', ...buyerOnly, asyncHandler(async (req, res) => {
  const favorites = await favoriteModel.findByBuyer(req.user.id);
  const vehicles = await Promise.all(favorites.map((f) => vehicleModel.findById(f.vehicle_id)));
  const rows = favorites.map((favorite, i) => {
    const vehicle = vehicles[i];
    return vehicle && vehicle.status === 'active'
      ? { favorite, unavailable: false, vehicle }
      : { favorite, unavailable: true };
  });
  res.render('buyer/favorites', { title: 'Saved', rows });
}));

router.post('/saved/:vehicleId/remove', ...buyerOnly, asyncHandler(async (req, res) => {
  await favoriteModel.remove(req.user.id, req.params.vehicleId);
  req.session.flash = { type: 'success', message: 'Removed from your saved list.' };
  res.redirect('/saved');
}));

router.post('/trade-up/interested', ...buyerOnly, asyncHandler(async (req, res) => {
  // Firestore IDs are opaque strings, not numbers — don't coerce these.
  const ownedPurchaseId = req.body.owned_purchase_id;
  const viewedVehicleId = req.body.viewed_vehicle_id;

  const activeEmi = await purchaseModel.findActiveEmiByBuyer(req.user.id);
  const ownedPurchase = activeEmi.find((p) => p.id === ownedPurchaseId);
  const viewedVehicle = await vehicleModel.findById(viewedVehicleId);

  if (!ownedPurchase || !viewedVehicle) {
    req.session.flash = { type: 'error', message: 'That offer is no longer available.' };
    return res.redirect(`/vehicles/${viewedVehicleId}`);
  }

  // Recomputed server-side from the fetched rows, not trusted from the POST body.
  const offer = adEngine.buildTradeUpOffer(ownedPurchase, viewedVehicle);

  await upgradeLeadModel.create({
    buyerId: req.user.id,
    buyerName: req.user.name,
    buyerEmail: req.user.email,
    ownedPurchaseId: ownedPurchase.id,
    ownedVehicleId: ownedPurchase.v_id,
    ownedMake: ownedPurchase.v_make,
    ownedModel: ownedPurchase.v_model,
    ownedYear: ownedPurchase.v_year,
    viewedVehicleId: viewedVehicle.id,
    viewedMake: viewedVehicle.make,
    viewedModel: viewedVehicle.model,
    viewedYear: viewedVehicle.year,
    viewedPrice: viewedVehicle.price,
    tradeInCredit: offer.tradeInCredit,
    extraPrincipal: offer.extraPrincipal,
    newMonthlyEmi: offer.newMonthlyEmi,
    newTenureMonths: offer.newTenureMonths,
    extensionMonths: offer.extensionMonths,
  });

  req.session.flash = { type: 'success', message: 'Thanks! A dealer will follow up on your trade-up offer.' };
  res.redirect(`/vehicles/${viewedVehicle.id}?sent=1`);
}));

module.exports = router;
