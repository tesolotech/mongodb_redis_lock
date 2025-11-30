const mongoose = require('mongoose');
const Redis = require('ioredis');
const Redlock = require('redlock');

// MongoDB setup
mongoose.connect('mongodb://localhost:27017/lockdemo');
mongoose.connection.on('connected', () => {
  console.log('✅ Connected to MongoDB');
});
mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error:', err);
});

const Task = mongoose.model('Task', new mongoose.Schema({
  status: String,
  data: Object,
}));

// Redis + Redlock setup
const redis = new Redis();
redis.on('connect', () => {
  console.log('✅ Connected to Redis');
});
redis.on('error', (err) => {
  console.error('❌ Redis connection error:', err);
});

const redlock = new Redlock([redis], {
  retryCount: 3,
  retryDelay: 200,
});

async function processRecord(record) {
  const lockKey = `locks:task:${record._id}`;
  const ttl = 5000;

  try {
    const lock = await redlock.acquire([lockKey], ttl);
    console.log(`🔒 Lock acquired for ${record._id}`);

    await Task.updateOne({ _id: record._id }, { $set: { status: 'processing' } });

    await new Promise(resolve => setTimeout(resolve, 3000));

    await Task.updateOne({ _id: record._id }, { $set: { status: 'done' } });
    console.log(`✅ Finished processing ${record._id}`);

    await lock.unlock();
    console.log(`🔓 Lock released for ${record._id}`);
  } catch (err) {
    if (err instanceof Redlock.LockError) {
      console.log(`⚠️ Task ${record._id} is already locked.`);
    } else {
      console.error('❌ Error:', err);
    }
  }
}

async function scheduler() {
  console.log('🔄 Running scheduler...');
  try {
    const pendingTasks = await Task.find({ status: 'pending' }).limit(10);
    console.log(`📋 Found ${pendingTasks.length} pending tasks`);
    
    for (const task of pendingTasks) {
      processRecord(task);
    }
  } catch (err) {
    console.error('❌ Scheduler error:', err);
  }
}

console.log('🚀 Starting distributed lock application...');
setInterval(scheduler, 5000);
