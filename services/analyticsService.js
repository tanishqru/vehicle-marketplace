const userModel = require('../models/userModel');
const vehicleModel = require('../models/vehicleModel');
const purchaseModel = require('../models/purchaseModel');
const upgradeLeadModel = require('../models/upgradeLeadModel');

async function dashboardCounts() {
  const [buyers, sellers, pendingSellers, activeListings, soldListings, totalSales, activeEmi, upgradeLeads] = await Promise.all([
    userModel.countByRole('buyer'),
    userModel.countByRole('seller'),
    userModel.listSellersByStatus('pending'),
    vehicleModel.countByStatus('active'),
    vehicleModel.countByStatus('sold'),
    purchaseModel.countAll(),
    purchaseModel.countActiveEmi(),
    upgradeLeadModel.countAll(),
  ]);
  const admins = await userModel.countByRole('admin');

  return {
    totalUsers: buyers + sellers + admins,
    buyers,
    sellers,
    pendingSellers: pendingSellers.length,
    activeListings,
    soldListings,
    totalSales,
    activeEmi,
    upgradeLeads,
  };
}

module.exports = { dashboardCounts };
