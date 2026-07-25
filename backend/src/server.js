const { createApp } = require('./app');
const { env } = require('./config/env');
const { prisma } = require('./infrastructure/database/prisma');

async function start() {
  const app = createApp();

  app.listen(env.port, () => {
    console.log(`EcoSmart API listening on http://localhost:${env.port}`);
  });
}

start().catch(async (err) => {
  console.error('Failed to start server', err);
  await prisma.$disconnect();
  process.exit(1);
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
