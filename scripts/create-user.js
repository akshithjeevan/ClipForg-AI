const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/clipforge');
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash('Password123!', salt);

  await mongoose.connection.collection('users').updateOne(
    { email: 'akshith@clipforge.ai' },
    {
      $set: {
        name: 'akshith',
        email: 'akshith@clipforge.ai',
        passwordHash: hash,
        credits: 500,
        subscriptionPlan: 'pro',
        role: 'admin',
        emailVerified: true,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  console.log('User akshith created successfully with Admin role and 500 credits!');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

