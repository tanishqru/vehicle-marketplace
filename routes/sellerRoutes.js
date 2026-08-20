const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const requireApprovedSeller = require('../middleware/requireApprovedSeller');
const vehicleModel = require('../models/vehicleModel');
const inquiryModel = require('../models/inquiryModel');
const sellerProfileModel = require('../models/sellerProfileModel');
const { colorTintFor } = require('../utils/colorTint');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
const sellerOnly = [requireAuth, requireRole('seller'), requireApprovedSeller];

router.get('/seller/dashboard', ...sellerOnly, asyncHandler(async (req, res) => {
  const vehicles = await vehicleModel.listBySeller(req.user.id);
  res.render('seller/dashboard', { title: 'Seller Dashboard', vehicles });
}));

router.get('/seller/listings/new', ...sellerOnly, (req, res) => {
  res.render('seller/listingForm', { title: 'New listing', vehicle: null, formAction: '/seller/listings' });
});

router.post('/seller/listings', ...sellerOnly, asyncHandler(async (req, res) => {
  const b = req.body;
  const colorSeed = colorTintFor(b.category, b.make);
  const vehicle = await vehicleModel.create({
    sellerId: req.user.id,
    category: b.category,
    make: b.make,
    model: b.model,
    year: Number(b.year),
    kmDriven: Number(b.kmDriven),
    fuelType: b.fuelType,
    transmission: b.transmission,
    condition: b.condition,
    price: Number(b.price),
    location: b.location,
    description: b.description,
    colorSeed,
  });
  req.session.flash = { type: 'success', message: 'Listing published.' };
  res.redirect(`/vehicles/${vehicle.id}`);
}));

router.get('/seller/listings/:id/edit', ...sellerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle || vehicle.seller_id !== req.user.id) return res.status(404).render('errors/404', { title: 'Not found' });
  res.render('seller/listingForm', { title: 'Edit listing', vehicle, formAction: `/seller/listings/${vehicle.id}` });
}));

router.post('/seller/listings/:id', ...sellerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle || vehicle.seller_id !== req.user.id) return res.status(404).render('errors/404', { title: 'Not found' });
  const b = req.body;
  await vehicleModel.update(vehicle.id, {
    category: b.category,
    make: b.make,
    model: b.model,
    year: Number(b.year),
    kmDriven: Number(b.kmDriven),
    fuelType: b.fuelType,
    transmission: b.transmission,
    condition: b.condition,
    price: Number(b.price),
    location: b.location,
    description: b.description,
  });
  req.session.flash = { type: 'success', message: 'Listing updated.' };
  res.redirect(`/vehicles/${vehicle.id}`);
}));

router.post('/seller/listings/:id/delete', ...sellerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle || vehicle.seller_id !== req.user.id) return res.status(404).render('errors/404', { title: 'Not found' });
  await vehicleModel.setStatus(vehicle.id, 'removed');
  req.session.flash = { type: 'success', message: 'Listing removed.' };
  res.redirect('/seller/dashboard');
}));

router.post('/seller/listings/:id/mark-sold', ...sellerOnly, asyncHandler(async (req, res) => {
  const vehicle = await vehicleModel.findById(req.params.id);
  if (!vehicle || vehicle.seller_id !== req.user.id) return res.status(404).render('errors/404', { title: 'Not found' });
  await vehicleModel.setStatus(vehicle.id, 'sold');
  req.session.flash = { type: 'success', message: 'Marked as sold.' };
  res.redirect('/seller/dashboard');
}));

router.get('/seller/inquiries', ...sellerOnly, asyncHandler(async (req, res) => {
  const inquiries = await inquiryModel.listBySeller(req.user.id);
  res.render('seller/inquiries', { title: 'Inquiries', inquiries });
}));

router.get('/seller/profile', ...sellerOnly, asyncHandler(async (req, res) => {
  const profile = await sellerProfileModel.findByUserId(req.user.id);
  res.render('seller/profile', { title: 'Dealer profile', profile });
}));

router.post('/seller/profile', ...sellerOnly, asyncHandler(async (req, res) => {
  await sellerProfileModel.update(req.user.id, {
    dealerName: req.body.dealerName,
    bio: req.body.bio,
    location: req.body.location,
  });
  req.session.flash = { type: 'success', message: 'Profile updated.' };
  res.redirect('/seller/profile');
}));

module.exports = router;
