import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

export const registerAdmin = async (req, res, next) => {
  try {
    const {
      name,
      phone,
      password,
      role,
      district,
      shopName,
      areaManagerName,
      areaManagerPhone,
      shopAddress,
      city,
      shopCode,
      gstNumber,
      upiId,
      upiQrImage,
    } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, phone and password are required',
      });
    }

    const cleanPhone = String(phone).trim();
    const exists = await Admin.findOne({ phone: cleanPhone });
    if (exists) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number already registered',
      });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const validRoles = ['dealer', 'manager', 'admin', 'superadmin'];

    const creator = req.admin || null;
    const assignedRole =
      creator?.role === 'manager'
        ? 'dealer'
        : validRoles.includes(role)
          ? role
          : 'dealer';

    const managerNameFinal =
      creator?.role === 'manager'
        ? creator.name
        : areaManagerName !== undefined
          ? String(areaManagerName).trim()
          : '';

    const managerPhoneFinal =
      creator?.role === 'manager'
        ? creator.phone
        : areaManagerPhone !== undefined
          ? String(areaManagerPhone).trim()
          : '';

    const districtFinal =
      district !== undefined && String(district).trim() !== ''
        ? String(district).trim()
        : creator?.district || '';

    const shopNameFinal =
      shopName !== undefined && String(shopName).trim() !== ''
        ? String(shopName).trim()
        : 'Balaji Communication';

    const admin = await Admin.create({
      name: String(name).trim(),
      phone: cleanPhone,
      password: hashedPassword,
      role: assignedRole,
      district: districtFinal,
      shopName: shopNameFinal,
      areaManagerName: managerNameFinal,
      areaManagerPhone: managerPhoneFinal,
      shopAddress: shopAddress !== undefined ? String(shopAddress).trim() : '',
      city: city !== undefined ? String(city).trim() : '',
      shopCode: shopCode !== undefined ? String(shopCode).trim() : '',
      gstNumber: gstNumber !== undefined ? String(gstNumber).trim() : '',
      upiId: upiId !== undefined ? String(upiId).trim() : '',
      upiQrImage: upiQrImage || '',
      createdBy: creator?._id || null,
    });

    const token = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    const userObj = admin.toObject();
    delete userObj.password;

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      dealerId: admin._id,
      managerId: admin.createdBy,
      admin: userObj,
    });
  } catch (err) {
    next(err);
  }
};

export const loginAdmin = async (req, res, next) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Phone and password are required',
      });
    }

    const admin = await Admin.findOne({ phone: String(phone).trim() });
    if (!admin || !(await bcrypt.compare(String(password), admin.password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    if (admin.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated',
      });
    }

    const token = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    const userObj = admin.toObject();
    delete userObj.password;

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      admin: userObj,
    });
  } catch (err) {
    next(err);
  }
};

export const getDealerProfile = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin._id).select('-password');
    if (!admin) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.json({ success: true, dealer: admin });
  } catch (err) {
    next(err);
  }
};

export const updateDealerProfile = async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'district',
      'shopName',
      'areaManagerName',
      'areaManagerPhone',
      'shopAddress',
      'city',
      'shopCode',
      'gstNumber',
      'upiId',
      'upiQrImage',
    ];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const updated = await Admin.findByIdAndUpdate(
      req.admin._id,
      updates,
      { new: true }
    ).select('-password');

    return res.json({
      success: true,
      message: 'Profile updated',
      dealer: updated,
    });
  } catch (err) {
    next(err);
  }
};

export const getAllUsers = async (req, res, next) => {
  try {
    let filter = {};
    if (req.admin.role === 'manager') {
      filter = { createdBy: req.admin._id, role: 'dealer' };
    }
    const users = await Admin.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    return res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
};
