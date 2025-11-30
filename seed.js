const mongoose = require('mongoose');

// MongoDB setup
mongoose.connect('mongodb://localhost:27017/lockdemo');
const Task = mongoose.model('Task', new mongoose.Schema({
  status: String,
  data: Object,
}));

async function seedTasks() {
  await Task.deleteMany({});
  const tasks = Array.from({ length: 10 }, (_, i) => ({
    status: 'pending',
    data: { message: `Task ${i + 1}` }
  }));
  await Task.insertMany(tasks);
  console.log('✅ Seeded 10 tasks');
  mongoose.disconnect();
}

seedTasks();
