require('dotenv').config();
const { db } = require('./firestore');
const userModel = require('../models/userModel');
const sellerProfileModel = require('../models/sellerProfileModel');
const vehicleModel = require('../models/vehicleModel');
const inquiryModel = require('../models/inquiryModel');
const purchaseModel = require('../models/purchaseModel');
const upgradeLeadModel = require('../models/upgradeLeadModel');
const emiService = require('../services/emiService');
const { colorTintFor } = require('../utils/colorTint');

const FORCE = process.argv.includes('--force');
const PASSWORD = 'password123';
const bcrypt = require('bcryptjs');

function monthsAgo(n) {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d;
}

function hash(pw) {
  return bcrypt.hashSync(pw, 10);
}

async function wipeCollection(name) {
  const snap = await db.collection(name).get();
  const batchSize = 400;
  for (let i = 0; i < snap.docs.length; i += batchSize) {
    const batch = db.batch();
    snap.docs.slice(i, i + batchSize).forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
}

async function main() {
  const existing = await userModel.listAll();
  if (existing.length > 0 && !FORCE) {
    console.log(`Database already has ${existing.length} users — skipping seed. Run with --force to wipe and reseed.`);
    return;
  }

  if (FORCE) {
    console.log('Wiping existing data...');
    await Promise.all(
      ['upgrade_leads', 'purchases', 'inquiries', 'vehicles', 'seller_profiles', 'users', 'sessions'].map(wipeCollection)
    );
  }

  console.log('Seeding database...\n');

  // --- Users ---
  await userModel.create({
    role: 'admin', name: 'Site Admin', email: 'admin@marketplace.demo', passwordHash: hash(PASSWORD),
  });

  const seller1 = await userModel.create({
    role: 'seller', name: 'Raj Malhotra', email: 'seller1@marketplace.demo', passwordHash: hash(PASSWORD), sellerStatus: 'approved',
  });
  await sellerProfileModel.create({ userId: seller1.id, dealerName: 'City Motors', bio: 'Certified pre-owned cars, 15 years in business.', location: 'Pune, MH' });

  const seller2 = await userModel.create({
    role: 'seller', name: 'Ananya Rao', email: 'seller2@marketplace.demo', passwordHash: hash(PASSWORD), sellerStatus: 'approved',
  });
  await sellerProfileModel.create({ userId: seller2.id, dealerName: 'Highway Bikes Co', bio: 'Two-wheeler specialists — sport, cruiser, and commuter bikes.', location: 'Bengaluru, KA' });

  const seller3 = await userModel.create({
    role: 'seller', name: 'Vikram Nair', email: 'seller3@marketplace.demo', passwordHash: hash(PASSWORD), sellerStatus: 'pending',
  });
  await sellerProfileModel.create({ userId: seller3.id, dealerName: 'Nair Auto Traders', bio: 'New dealership, applying for approval.', location: 'Kochi, KL' });

  const demoBuyer = await userModel.create({
    role: 'buyer', name: 'Demo Buyer', email: 'demo@marketplace.demo', passwordHash: hash(PASSWORD),
  });
  const buyer2 = await userModel.create({
    role: 'buyer', name: 'Priya Sharma', email: 'buyer2@marketplace.demo', passwordHash: hash(PASSWORD),
  });
  const buyer3 = await userModel.create({
    role: 'buyer', name: 'Arjun Verma', email: 'buyer3@marketplace.demo', passwordHash: hash(PASSWORD),
  });

  // --- Vehicles ---
  const byName = {};
  async function addVehicle(sellerId, v) {
    const vehicle = await vehicleModel.create({ sellerId, colorSeed: colorTintFor(v.category, v.make), ...v });
    byName[`${v.make}|${v.model}`] = vehicle;
    return vehicle;
  }

  const cars = [
    { category: 'car', make: 'Honda', model: 'Amaze', year: 2016, kmDriven: 62000, fuelType: 'petrol', transmission: 'manual', condition: 'good', price: 450000, location: 'Pune, MH', description: 'Well-maintained single-owner sedan, full service history.' },
    { category: 'car', make: 'Honda', model: 'City', year: 2021, kmDriven: 28000, fuelType: 'petrol', transmission: 'automatic', condition: 'excellent', price: 1150000, location: 'Pune, MH', description: 'Top-spec ZX trim, sunroof, still under manufacturer warranty.' },
    { category: 'car', make: 'Maruti Suzuki', model: 'Swift', year: 2019, kmDriven: 41000, fuelType: 'petrol', transmission: 'manual', condition: 'good', price: 620000, location: 'Mumbai, MH', description: 'Peppy hatchback, recently serviced, new tyres.' },
    { category: 'car', make: 'Hyundai', model: 'Creta', year: 2020, kmDriven: 35000, fuelType: 'diesel', transmission: 'automatic', condition: 'excellent', price: 1450000, location: 'Pune, MH', description: 'SX(O) variant, panoramic sunroof, ventilated seats.' },
    { category: 'car', make: 'Toyota', model: 'Innova', year: 2018, kmDriven: 78000, fuelType: 'diesel', transmission: 'manual', condition: 'good', price: 1350000, location: 'Nashik, MH', description: '7-seater, fleet-maintained, always garaged.' },
    { category: 'car', make: 'Tata', model: 'Nexon', year: 2022, kmDriven: 15000, fuelType: 'electric', transmission: 'automatic', condition: 'excellent', price: 1250000, location: 'Pune, MH', description: 'EV variant, low running cost, home charger included.' },
  ];
  for (const v of cars) await addVehicle(seller1.id, v);

  const bikes = [
    { category: 'bike', make: 'Royal Enfield', model: 'Classic 350', year: 2020, kmDriven: 18000, fuelType: 'petrol', transmission: 'manual', condition: 'excellent', price: 135000, location: 'Bengaluru, KA', description: 'Single owner, chrome kit, recently serviced.' },
    { category: 'bike', make: 'Honda', model: 'Activa 5G', year: 2021, kmDriven: 9000, fuelType: 'petrol', transmission: 'automatic', condition: 'excellent', price: 65000, location: 'Bengaluru, KA', description: 'Barely used scooter, ideal city commuter.' },
    { category: 'bike', make: 'Yamaha', model: 'R15 V4', year: 2022, kmDriven: 6000, fuelType: 'petrol', transmission: 'manual', condition: 'excellent', price: 175000, location: 'Bengaluru, KA', description: 'Track-ready sport bike, stock exhaust, no mods.' },
    { category: 'bike', make: 'Bajaj', model: 'Pulsar NS200', year: 2019, kmDriven: 22000, fuelType: 'petrol', transmission: 'manual', condition: 'good', price: 95000, location: 'Chennai, TN', description: 'New tyres and chain sprocket set fitted last month.' },
    { category: 'bike', make: 'KTM', model: 'Duke 200', year: 2020, kmDriven: 14000, fuelType: 'petrol', transmission: 'manual', condition: 'good', price: 130000, location: 'Bengaluru, KA', description: 'Naked streetfighter, well cared for, minor cosmetic wear.' },
    { category: 'bike', make: 'TVS', model: 'Apache RTR 160', year: 2021, kmDriven: 11000, fuelType: 'petrol', transmission: 'manual', condition: 'excellent', price: 88000, location: 'Hyderabad, TS', description: 'Sporty commuter, disc brakes both ends.' },
  ];
  for (const v of bikes) await addVehicle(seller2.id, v);

  // --- Purchases ---
  // Load-bearing seed row: demo buyer is 12 months into a 36-month EMI on a Honda Amaze.
  const amaze = byName['Honda|Amaze'];
  const downPct = 20;
  const tenureMonths = 36;
  const downPayment = Math.round(amaze.price * (downPct / 100));
  const principal = amaze.price - downPayment;
  const monthlyEmi = emiService.computeMonthlyEmi(principal, tenureMonths);

  await purchaseModel.create({
    vehicleId: amaze.id,
    buyerId: demoBuyer.id,
    purchaseType: 'emi',
    priceAtPurchase: amaze.price,
    downPayment,
    downPaymentPct: downPct,
    tenureMonths,
    interestRateAnnual: emiService.RATE_ANNUAL,
    monthlyEmi,
    remainingMonths: tenureMonths - 12,
    status: 'active',
    createdAt: monthsAgo(12),
  });
  await vehicleModel.setStatus(amaze.id, 'sold');

  // buyer2 bought a bike outright — exercises the generic-ad path (no active EMI).
  const activa = byName['Honda|Activa 5G'];
  await purchaseModel.create({
    vehicleId: activa.id,
    buyerId: buyer2.id,
    purchaseType: 'outright',
    priceAtPurchase: activa.price,
    createdAt: monthsAgo(3),
  });
  await vehicleModel.setStatus(activa.id, 'sold');

  // --- Inquiries ---
  const swift = byName['Maruti Suzuki|Swift'];
  await inquiryModel.create({ vehicleId: swift.id, buyerId: buyer3.id, message: 'Is the price negotiable? Can I see the service records?' });
  const r15 = byName['Yamaha|R15 V4'];
  await inquiryModel.create({ vehicleId: r15.id, buyerId: demoBuyer.id, message: 'Any accident history on this one?' });

  // --- Pre-existing upgrade lead so the admin log isn't empty on first load ---
  const creta = byName['Hyundai|Creta'];
  const demoEmiPurchases = await purchaseModel.findActiveEmiByBuyer(demoBuyer.id);
  const demoEmiPurchase = demoEmiPurchases[0];
  const adEngine = require('../services/adEngine');
  const priorOffer = adEngine.buildTradeUpOffer(demoEmiPurchase, creta);
  await upgradeLeadModel.create({
    buyerId: demoBuyer.id,
    buyerName: demoBuyer.name,
    buyerEmail: demoBuyer.email,
    ownedPurchaseId: demoEmiPurchase.id,
    ownedVehicleId: demoEmiPurchase.v_id,
    ownedMake: demoEmiPurchase.v_make,
    ownedModel: demoEmiPurchase.v_model,
    ownedYear: demoEmiPurchase.v_year,
    viewedVehicleId: creta.id,
    viewedMake: creta.make,
    viewedModel: creta.model,
    viewedYear: creta.year,
    viewedPrice: creta.price,
    tradeInCredit: priorOffer.tradeInCredit,
    extraPrincipal: priorOffer.extraPrincipal,
    newMonthlyEmi: priorOffer.newMonthlyEmi,
    newTenureMonths: priorOffer.newTenureMonths,
    extensionMonths: priorOffer.extensionMonths,
    createdAt: monthsAgo(1),
  });

  console.log('Seed complete.\n');
  console.log('Demo accounts (password for all: "%s"):', PASSWORD);
  console.log('  Admin        admin@marketplace.demo');
  console.log('  Seller (ok)  seller1@marketplace.demo  (City Motors)');
  console.log('  Seller (ok)  seller2@marketplace.demo  (Highway Bikes Co)');
  console.log('  Seller (pending) seller3@marketplace.demo  (Nair Auto Traders)');
  console.log('  Buyer (active EMI on a Honda Amaze) demo@marketplace.demo  <-- log in as this one, open any other car listing');
  console.log('  Buyer (owns a bike outright)        buyer2@marketplace.demo');
  console.log('  Buyer (no purchases)                buyer3@marketplace.demo');
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
