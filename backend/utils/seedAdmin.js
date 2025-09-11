import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

const seedAdmin = async () => {
  try {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGO_URI/MONGODB_URI is not set');
    }

    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    // Optional: allow overriding default credentials through env
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@oralvis.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123!';

    // Find existing admin (any admin)
    let adminUser = await User.findOne({ role: 'admin' });

    if (adminUser) {
      // Reactivate and optionally reset password
      const updates = { isActive: true };
      if (process.env.RESET_ADMIN_PASSWORD === 'true' && adminPassword) {
        adminUser.password = adminPassword;
      }
      adminUser.isActive = true;
      await adminUser.save();
      console.log('✅ Admin user reactivated:', adminUser.email);
    } else {
      // Create admin user
      adminUser = await User.create({
        name: 'Admin User',
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
        isActive: true
      });
      console.log('✅ Admin user created successfully:', adminUser.email);
    }

    console.log('Login credentials:');
    console.log(' Email:', adminUser.email);
    console.log(' Password:', process.env.RESET_ADMIN_PASSWORD === 'true' ? adminPassword : '(unchanged)');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding admin:', error);
    process.exit(1);
  }
};

seedAdmin();
