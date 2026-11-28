import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserModel } from './models/User';

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/clipforge');
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash('Password123!', salt);

  await UserModel.findOneAndUpdate(
    { email: 'akshith@clipforge.ai' },
    {
      name: 'akshith',
      email: 'akshith@clipforge.ai',
      passwordHash: hash,
      credits: 500,
      subscriptionPlan: 'pro',
      role: 'admin',
      emailVerified: true,
    },
    { upsert: true, new: true }
  );

  console.log('User akshith successfully created/updated in MongoDB with Pro admin plan and 500 credits!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

