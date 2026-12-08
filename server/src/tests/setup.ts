// Digər modullardan ƏVVƏL import olunmalıdır: env modulu bu dəyərləri yükləmə zamanı oxuyur.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-'.padEnd(48, 'x');
// Real URI testdə connectDB-yə ayrıca ötürülür (yaddaşdakı MongoDB)
process.env.MONGO_URI = 'mongodb://placeholder-for-tests';
process.env.CRON_SECRET = 'cron-secret-'.padEnd(40, 'y');
