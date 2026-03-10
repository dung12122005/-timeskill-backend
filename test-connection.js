// Test MongoDB Connection
const mongoose = require('mongoose');
require('dotenv').config();

console.log('🔍 Testing MongoDB Connection...\n');
console.log('MongoDB URI:', process.env.MONGODB_URI ? '✅ Found' : '❌ Not found in .env');
console.log('');

if (!process.env.MONGODB_URI) {
  console.error('❌ ERROR: MONGODB_URI not found in .env file');
  console.log('\nSteps to fix:');
  console.log('1. Make sure .env file exists');
  console.log('2. Update MONGODB_URI in .env file');
  console.log('3. Run this script again');
  process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ SUCCESS: MongoDB connected successfully!');
    console.log('📊 Database:', mongoose.connection.db.databaseName);
    console.log('🌐 Host:', mongoose.connection.host);
    console.log('');
    console.log('✨ Your database is ready to use!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ ERROR: MongoDB connection failed');
    console.error('');
    console.error('Error details:');
    console.error(err.message);
    console.error('');
    console.log('Common issues:');
    console.log('1. Check MONGODB_URI in .env file');
    console.log('2. Verify username and password');
    console.log('3. Check IP whitelist (MongoDB Atlas)');
    console.log('4. Ensure network connection is stable');
    process.exit(1);
  });