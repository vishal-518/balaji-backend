import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['dealer', 'manager', 'admin', 'superadmin'],
      default: 'dealer',
    },
    district: { type: String, default: '', trim: true },
    shopName: { type: String, default: 'Balaji Communication', trim: true },
    areaManagerName: { type: String, default: '', trim: true },
    areaManagerPhone: { type: String, default: '', trim: true },
    shopAddress: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    shopCode: { type: String, default: '', trim: true },
    gstNumber: { type: String, default: '', trim: true },
    upiId: { type: String, default: '', trim: true },
    upiQrImage: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null }, // Manager ID
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Admin', adminSchema);
