// PM2 process configuration for single-VPS deployment (Node 20+/24+)
// Start all: pm2 start deploy/ecosystem.config.cjs --env production
// Zero-downtime reload: pm2 reload deploy/ecosystem.config.cjs --env production

module.exports = {
  apps: [
    {
      name: 'plusminus-api',
      cwd: './apps/server',
      script: 'app.js',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 10000,
      max_memory_restart: '512M',
      env_production: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: 3300,
      },
    },
    {
      name: 'plusminus-worker',
      cwd: './apps/server',
      script: 'src/workers/emailWorker.js',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 10000,
      max_memory_restart: '256M',
      env_production: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'plusminus-web',
      cwd: './apps/web',
      script: '.output/server/index.mjs',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 10000,
      max_memory_restart: '512M',
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
        HOST: '127.0.0.1',
        API_PROXY_TARGET: 'http://127.0.0.1:3300',
        SITE_URL: 'https://plusminus.am',
      },
    },
  ],
}
