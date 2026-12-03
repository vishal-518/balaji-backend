import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ success: false, message: 'Token is missing' });
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is missing in environment variables');
      return res.status(500).json({ success: false, message: 'Server authentication configuration error' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(decoded.id).select('-password');

    if (!admin) {
      return res.status(401).json({ success: false, message: 'Account not found' });
    }
    if (admin.isActive === false) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    req.admin = admin;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired. Please login again' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid authentication token' });
    }
    return res.status(401).json({ success: false, message: 'Authentication failed' });
  }
};

// Abhi admin aur superadmin dono ko full access hai
export const fullAdminAccess = (req, res, next) => {
  if (!req.admin || !['admin', 'superadmin'].includes(req.admin.role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin or Superadmin only',
    });
  }
  next();
};

export const managerOrAbove = (req, res, next) => {
  if (!req.admin || !['manager', 'admin', 'superadmin'].includes(req.admin.role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Manager or higher role required',
    });
  }
  next();
};
