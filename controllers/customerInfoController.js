import CustomerInfo from '../models/CustomerInfo.js';
import Admin from '../models/Admin.js';
import { sendDeviceCommand } from '../services/fcmService.js';
import { buildProvisioningPayload } from '../services/qrService.js';

async function getScopedCustomerFilter(reqUser) {
  if (!reqUser) return {};
  if (reqUser.role === 'admin' || reqUser.role === 'superadmin') {
    return {};
  }
  if (reqUser.role === 'manager') {
    const subDealers = await Admin.find({ createdBy: reqUser._id, role: 'dealer' }).select('_id');
    const dealerIds = subDealers.map((d) => d._id);
    return {
      $or: [
        { managerId: reqUser._id },
        { createdBy: { $in: dealerIds } },
      ],
    };
  }
  // Dealer -> sirf apne create kiye gaye customers
  return { createdBy: reqUser._id };
}

export const saveCustomerInfo = async (req, res, next) => {
  try {
    const {
      customerPhoto,
      name,
      phone,
      alternateName,
      alternateNumber,
      address,
      imei1,
      imei2,
      model,
      emiAmount,
      totalEmis,
    } = req.body;

    const existing = await CustomerInfo.findOne({ imei1 });
    if (existing) {
      return res.status(400).json({ success: false, message: 'IMEI 1 already registered!' });
    }

    const customerRecord = await CustomerInfo.create({
      customerPhoto: customerPhoto || '',
      name,
      phone,
      alternateName: alternateName || '',
      alternateNumber: alternateNumber || '',
      address: address || 'Kalwara, Jaipur',
      imei1,
      imei2: imei2 || '',
      model: model || 'Syncing...',
      emiAmount: emiAmount ? Number(emiAmount) : 0,
      totalEmis: totalEmis ? Number(totalEmis) : 0,
      createdBy: req.admin?._id || null,
      managerId: req.admin?.createdBy || null, // Dealer ka manager automatically link hoga
    });

    const qrPayload = buildProvisioningPayload(imei1);

    res.status(201).json({
      success: true,
      message: 'Customer & Device saved successfully!',
      customer: customerRecord,
      qrPayload,
    });
  } catch (err) {
    next(err);
  }
};

export const getAllCustomerInfo = async (req, res, next) => {
  try {
    const filter = await getScopedCustomerFilter(req.admin);
    const list = await CustomerInfo.find(filter)
      .populate('createdBy', 'name phone shopName district')
      .sort({ createdAt: -1 });
    res.json({ success: true, customers: list });
  } catch (err) {
    next(err);
  }
};

export const lockCustomerPhone = async (req, res, next) => {
  try {
    const { id, amount, reason } = req.body;
    const record = await CustomerInfo.findById(id);
    if (!record) return res.status(404).json({ success: false, message: 'Customer record not found' });

    const dealer = req.admin || {};

    record.isLocked = true;
    record.lockReason = reason || `Device Locked by ${dealer.shopName || 'Balaji Communication'}`;
    await record.save();

    if (record.fcmToken) {
      await sendDeviceCommand(record.fcmToken, 'LOCK_DEVICE', {
        amount: String(amount || record.emiAmount || 0),
        reason: record.lockReason,
        shopName: dealer.shopName || 'Balaji Communication',
        dealerPhone: dealer.phone || '9636690689',
        upiId: dealer.upiId || '',
        upiQrImage: dealer.upiQrImage || '',
      });
    }

    res.json({ success: true, message: 'Device locked successfully', customer: record });
  } catch (err) {
    next(err);
  }
};

export const unlockCustomerPhone = async (req, res, next) => {
  try {
    const { id } = req.body;
    const record = await CustomerInfo.findById(id);
    if (!record) return res.status(404).json({ success: false, message: 'Customer record not found' });

    record.isLocked = false;
    record.lockReason = '';
    await record.save();

    if (record.fcmToken) {
      await sendDeviceCommand(record.fcmToken, 'UNLOCK_DEVICE');
    }

    res.json({ success: true, message: 'Device unlocked successfully', customer: record });
  } catch (err) {
    next(err);
  }
};

export const syncCustomerPhone = async (req, res, next) => {
  try {
    const {
      customerId,
      imei,
      imei1,
      fcmToken,
      model,
      osVersion,
      battery,
      location,
      latitude,
      longitude,
    } = req.body;

    const targetImei = imei1 || imei;

    const query = customerId
      ? { _id: customerId }
      : { $or: [{ imei1: targetImei }, { imei2: targetImei }] };

    const record = await CustomerInfo.findOne(query);
    if (!record) return res.status(404).json({ success: false, message: 'Device not found' });

    if (fcmToken) record.fcmToken = fcmToken;
    if (model) record.model = model;
    if (osVersion) record.osVersion = osVersion;
    if (battery !== undefined && battery !== null) record.battery = Number(battery);
    if (location) record.location = location;
    if (latitude !== undefined && latitude !== null) record.latitude = Number(latitude);
    if (longitude !== undefined && longitude !== null) record.longitude = Number(longitude);
    record.lastSync = new Date();
    await record.save();

    res.json({
      success: true,
      isLocked: record.isLocked,
      emiAmount: record.emiAmount,
      lockReason: record.lockReason,
      status: record.status || 'ACTIVE',
    });
  } catch (err) {
    next(err);
  }
};

export const getStats = async (req, res, next) => {
  try {
    const filter = await getScopedCustomerFilter(req.admin);
    const totalDevices = await CustomerInfo.countDocuments(filter);
    const lockedFilter = { ...filter, isLocked: true };
    const lockedDevices = await CustomerInfo.countDocuments(lockedFilter);
    const overdueRecords = await CustomerInfo.find(lockedFilter);
    const totalOverdueAmount = overdueRecords.reduce(
      (sum, item) => sum + (Number(item.emiAmount) || 0),
      0
    );

    res.json({
      success: true,
      stats: { totalDevices, lockedDevices, totalOverdueAmount },
    });
  } catch (err) {
    next(err);
  }
};

export const pingCustomerDevice = async (req, res, next) => {
  try {
    const { id } = req.body;
    const record = await CustomerInfo.findById(id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Customer record not found' });
    }

    if (record.fcmToken) {
      try {
        await sendDeviceCommand(record.fcmToken, 'PING_DEVICE', {
          timestamp: String(Date.now()),
        });
      } catch (fcmErr) {
        console.error('FCM Ping Warning:', fcmErr.message);
      }
    }

    res.json({
      success: true,
      message: 'Live location sync request sent!',
      customer: record,
    });
  } catch (err) {
    next(err);
  }
};

export const releaseCustomerDevice = async (req, res, next) => {
  try {
    const { id } = req.body;
    const record = await CustomerInfo.findById(id);
    if (!record) return res.status(404).json({ success: false, message: 'Customer record not found' });

    if (record.fcmToken) {
      await sendDeviceCommand(record.fcmToken, 'RELEASE_DEVICE');
    }

    record.isLocked = false;
    record.lockReason = '';
    record.status = 'RELEASED';
    await record.save();

    res.json({
      success: true,
      message: 'Device Owner release command sent successfully!',
      customer: record,
    });
  } catch (err) {
    next(err);
  }
};
