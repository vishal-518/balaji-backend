import mongoose from 'mongoose';

const customerInfoSchema = new mongoose.Schema(
  {
    customerPhoto: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    alternateName: { type: String, default: '', trim: true },
    alternateNumber: { type: String, default: '', trim: true },
    address: { type: String, default: 'Kalwara, Jaipur', trim: true },

    imei1: { type: String, required: true, unique: true, trim: true },
    imei2: { type: String, default: '', trim: true },
    model: { type: String, default: 'Android Smartphone' },
    osVersion: { type: String, default: '' },

    emiAmount: { type: Number, default: 0 },
    totalEmis: { type: Number, default: 6 },
    paidEmis: { type: Number, default: 0 },
    fcmToken: { type: String, default: '' },
    isLocked: { type: Boolean, default: false },
    lockReason: { type: String, default: '' },
    status: {
      type: String,
      enum: ['ACTIVE', 'RELEASED'],
      default: 'ACTIVE',
    },
    battery: { type: Number, default: 100 },
    location: { type: String, default: 'Syncing GPS...' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    lastSync: { type: Date, default: Date.now },

    // Strict Hierarchy Ownership
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null }, // Dealer ID
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null }, // District Manager ID
  },
  { timestamps: true }
);

export default mongoose.model('CustomerInfo', customerInfoSchema);
