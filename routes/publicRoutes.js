const express = require('express');
const vehicleModel = require('../models/vehicleModel');
const adEngine = require('../services/adEngine');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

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
  res.render('vehicleDetail', {
    title: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
    vehicle,
    ad,
    tradeUpSent,
  });
}));

module.exports = router;
