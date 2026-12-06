import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppUrl,
  calculateEMI,
  calculateIndicativeExchange,
  checkAppointmentConflict,
  evaluateListingAgainstInventory,
  formatINR,
  formatINRShort,
  hasPermission,
  isCampaignActive,
  isIsoDateInIstRange,
  parseCsvRows,
  runIdempotentPhase1Migration,
  validateImportUrlHost,
  validateSafeUrl,
} from './domainLogic';
import { PHASE1_MASTER_DATASET } from '../data/phase1Dataset';
import type { PromotionalCampaign, TestDriveAppointment } from '../types/domain';

test('formatINR formats Indian numbering system and handles nulls honestly', () => {
  assert.equal(formatINR(485000), '₹4,85,000');
  assert.equal(formatINR(1380000), '₹13,80,000');
  assert.equal(formatINR(null), 'Price on Request');
  assert.equal(formatINR(500000, true), 'Price on Request');
  assert.equal(formatINRShort(485000), '₹4.85 Lakh');
  assert.equal(formatINRShort(12500000), '₹1.25 Cr');
});

test('calculateEMI computes reducing-balance EMI and zero-interest correctly', () => {
  // Zero interest test: 3,60,000 loan over 36 months = 10,000/month, 0 interest
  const zero = calculateEMI(500000, 140000, 0, 36);
  assert.equal(zero.loanAmount, 360000);
  assert.equal(zero.monthlyEmi, 10000);
  assert.equal(zero.totalInterest, 0);
  assert.equal(zero.totalPayable, 360000);

  // Standard reducing-balance test: 5,00,000 @ 10.5% for 60 months ≈ 10,747/mo
  const std = calculateEMI(600000, 100000, 10.5, 60);
  assert.equal(std.loanAmount, 500000);
  assert.equal(std.monthlyEmi, 10747);
  assert.ok(std.totalInterest > 140000 && std.totalInterest < 150000);

  // Full down payment -> zero EMI
  const paid = calculateEMI(400000, 400000, 11, 36);
  assert.equal(paid.monthlyEmi, 0);
  assert.equal(paid.loanAmount, 0);
});

test('calculateIndicativeExchange computes balance payable or credit cleanly', () => {
  const upgrade = calculateIndicativeExchange(785000, 300000);
  assert.equal(upgrade.indicativeBalancePayable, 485000);
  assert.equal(upgrade.indicativeRefundOrCredit, 0);
  assert.equal(upgrade.isNonBindingEstimate, true);

  const downgrade = calculateIndicativeExchange(300000, 420000);
  assert.equal(downgrade.indicativeBalancePayable, 0);
  assert.equal(downgrade.indicativeRefundOrCredit, 120000);
});

test('RBAC permission matrix restricts sensitive actions by role', () => {
  assert.equal(hasPermission('super_admin', 'staff:manage'), true);
  assert.equal(hasPermission('dealership_manager', 'staff:manage'), false);
  assert.equal(hasPermission('dealership_manager', 'crm:assign'), true);
  assert.equal(hasPermission('sales_executive', 'crm:view_assigned'), true);
  assert.equal(hasPermission('sales_executive', 'crm:view_all'), false);
  assert.equal(hasPermission('sales_executive', 'inventory:manage'), false);
  assert.equal(hasPermission('inventory_manager', 'inventory:manage'), true);
  assert.equal(hasPermission('inventory_manager', 'cms:manage'), false);
  assert.equal(hasPermission('content_manager', 'cms:manage'), true);
  assert.equal(hasPermission('content_manager', 'crm:view_all'), false);
});

test('URL and SSRF validation blocks private networks, javascript schemes, and non-allowlisted hosts', () => {
  assert.equal(validateSafeUrl('javascript:alert(1)').valid, false);
  assert.equal(validateSafeUrl('data:text/html,hi').valid, false);
  assert.equal(validateSafeUrl('https://www.instagram.com/mt_car_deals_/').valid, true);

  assert.equal(validateImportUrlHost('https://www.olx.in/profile/431532751').allowed, true);
  assert.equal(validateImportUrlHost('https://www.carwale.com/used/lucknow/dealers/mt-car-deal/').allowed, true);
  assert.equal(validateImportUrlHost('http://127.0.0.1:3000/api/admin').allowed, false);
  assert.equal(validateImportUrlHost('https://169.254.169.254/latest/meta-data').allowed, false);
  assert.equal(validateImportUrlHost('https://192.168.1.5/admin').allowed, false);
  assert.equal(validateImportUrlHost('https://evil.example.com/olx.in').allowed, false);
});

test('duplicate & conflict detection catches price conflicts and suspicious odometers', () => {
  const existing = PHASE1_MASTER_DATASET.slice(0, 10);
  const res = evaluateListingAgainstInventory(
    {
      sourceListingId: 'CW-NEW-999',
      brand: 'Hyundai',
      model: 'Creta',
      variant: 'SX(O) Diesel',
      manufacturingYear: 2023,
      colour: 'Black',
      kilometres: 32000,
      askingPrice: 1550000,
      photoReferences: [],
      sourcePlatform: 'CarWale',
    },
    existing
  );
  assert.equal(res.matchType, 'probable_vehicle_match');
  assert.equal(res.matchedVehicleId, 'veh-p1-001');
  assert.ok(res.conflicts.some((c) => c.includes('Conflicting prices')));
  assert.ok(res.warnings.some((w) => w.includes('Missing authorized')));
});

test('idempotent Phase 1 migration preserves 24 records cleanly and avoids duplicates on re-run', () => {
  const run1 = runIdempotentPhase1Migration(PHASE1_MASTER_DATASET, [], []);
  assert.equal(run1.report.totalSourceRecords, 24);
  assert.equal(run1.report.primaryCatalogueCount, 10);
  assert.equal(run1.report.historicalReferenceCount, 14);
  assert.ok(run1.vehiclesToAdd.length >= 10);
  assert.ok(run1.queueItemsToAdd.length > 0);
  // Every unconfirmed record stays unconfirmed
  assert.ok(run1.vehiclesToAdd.every((v) => v.availabilityStatus === 'unconfirmed'));

  // Second run must add zero new vehicles and zero duplicate queue items
  const run2 = runIdempotentPhase1Migration(
    PHASE1_MASTER_DATASET,
    run1.vehiclesToAdd,
    run1.queueItemsToAdd
  );
  assert.equal(run2.vehiclesToAdd.length, 0);
  assert.equal(run2.queueItemsToAdd.length, 0);
});

test('appointment conflict check prevents double booking same vehicle or exceeding showroom capacity', () => {
  const existing: TestDriveAppointment[] = [
    {
      id: 'apt-1',
      leadId: null,
      vehicleId: 'veh-p1-001',
      vehicleTitle: '2019 Maruti Suzuki Swift VXi',
      customerName: 'Aarav Verma',
      customerPhone: '9876543210',
      preferredDate: '2026-12-10',
      preferredTimeSlot: '11:00',
      message: null,
      status: 'confirmed',
      assignedStaffId: null,
      adminNotes: null,
      createdAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
    },
    {
      id: 'apt-2',
      leadId: null,
      vehicleId: 'veh-p1-002',
      vehicleTitle: '2020 Maruti Suzuki WagonR LXi CNG',
      customerName: 'Neha Singh',
      customerPhone: '9876543211',
      preferredDate: '2026-12-10',
      preferredTimeSlot: '11:00',
      message: null,
      status: 'confirmed',
      assignedStaffId: null,
      adminNotes: null,
      createdAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
    },
  ];

  // Same vehicle conflict
  assert.equal(
    checkAppointmentConflict(existing, '2026-12-10', '11:00', 'veh-p1-001', 3).hasConflict,
    true
  );
  // Capacity full conflict (2 confirmed appointments with capacity 2)
  assert.equal(
    checkAppointmentConflict(existing, '2026-12-10', '11:00', 'veh-p1-005', 2).hasConflict,
    true
  );
  // Different slot is clear
  assert.equal(
    checkAppointmentConflict(existing, '2026-12-10', '14:00', 'veh-p1-001', 2).hasConflict,
    false
  );
});

test('campaign expiry, IST date filtering, CSV parsing, and WhatsApp URL builder work accurately', () => {
  const activeCamp: PromotionalCampaign = {
    id: 'c1',
    title: 'Weekend Showcase',
    occasion: 'Weekend Showroom Event',
    headline: 'Weekend Visit',
    supportingText: 'Inspect cars in Aliganj',
    ctaLabel: 'Book Visit',
    targetPath: '/contact',
    desktopImageUrl: null,
    mobileImageUrl: null,
    relevantVehicleIds: [],
    startDate: '2026-12-01',
    expiryDate: '2026-12-15',
    status: 'published',
    dealerApproved: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
  assert.equal(isCampaignActive(activeCamp, '2026-12-05'), true);
  assert.equal(isCampaignActive(activeCamp, '2026-12-20'), false);

  assert.equal(
    isIsoDateInIstRange('2026-12-05T10:00:00+05:30', 'today', undefined, undefined, new Date('2026-12-05T14:00:00+05:30')),
    true
  );

  const csv = 'brand,model,year,price\n"Maruti Suzuki","Swift",2019,485000\nHyundai,i20,2018,525000';
  const parsed = parseCsvRows(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].brand, 'Maruti Suzuki');
  assert.equal(parsed[1].price, '525000');

  const waUrl = buildWhatsAppUrl(
    'https://wa.me/919453131473',
    'Hello MT Motors, I am interested in the {vehicleTitle}, advertised at {price}.',
    { vehicleTitle: '2019 Maruti Suzuki Swift VXi', price: '₹4,85,000' }
  );
  assert.ok(waUrl.startsWith('https://wa.me/919453131473?text='));
  assert.ok(decodeURIComponent(waUrl).includes('2019 Maruti Suzuki Swift VXi'));
});
