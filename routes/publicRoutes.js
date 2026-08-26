const express = require('express');
const vehicleModel = require('../models/vehicleModel');
const adEngine = require('../services/adEngine');
const favoriteModel = require('../models/favoriteModel');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
const MAX_COMPARE = 4;

router.get('/', asyncHandler(async (req, res) => {
  const vehicles = (await vehicleModel.listActive()).slice(0, 8);
  res.render('home', { title: 'Home', vehicles });
}));

router.get('/browse', asyncHandler(async (req, res) => {
  const filters = {
    category: req.query.category || '',
    make: req.query.make || '',
    minPrice: req.query.minPrice || '',
    maxPrice: req.query.maxPrice || '',
  };
  const vehicles = await vehicleModel.listActive(filters);
  res.render('browse', { title: 'Browse', vehicles, filters });
}));

router.get('/vehicles/:id', asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle) return res.status(404).render('errors/404', { title: 'Not found' });

  const isOwnerOrAdmin = req.user && (req.user.role === 'admin' || req.user.id === vehicle.seller_id);
  if (vehicle.status === 'removed' && !isOwnerOrAdmin) {
    return res.status(404).render('errors/404', { title: 'Not found' });
  }

  const ad = await adEngine.buildAdForVehicleView(vehicle, req.user);
  const tradeUpSent = req.query.sent === '1';
  const isFavorited = req.user && req.user.role === 'buyer'
    ? Boolean(await favoriteModel.findOne(req.user.id, vehicle.id))
    : false;
  res.render('vehicleDetail', {
    title: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
    vehicle,
    ad,
    tradeUpSent,
    isFavorited,
  });
}));

router.get('/compare', asyncHandler(async (req, res) => {
  const ids = (req.query.ids || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, MAX_COMPARE);
  if (ids.length === 0) {
    req.session.flash = { type: 'error', message: 'Select at least one vehicle to compare.' };
    return res.redirect('/browse');
  }

  // Server-side cap is authoritative — ids comes straight from the query
  // string, which the client-side checkbox cap doesn't actually enforce.
  const vehicles = await Promise.all(ids.map((id) => vehicleModel.findById(id)));
  const rows = ids.map((id, i) => {
    const vehicle = vehicles[i];
    return vehicle && vehicle.status === 'active' ? { id, unavailable: false, vehicle } : { id, unavailable: true };
  });

  res.render('compare', { title: 'Compare vehicles', rows });
}));

module.exports = router;
