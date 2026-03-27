module.exports = {
  apps: [
    {
      name: 'ats-webapp',
      script: 'npx',
      args: 'wrangler pages dev dist --d1=ats-production --local --ip 0.0.0.0 --port 3000',
      env: { NODE_ENV: 'development', PORT: 3000 },
      watch: false,
      instances: 1,
      exec_mode: 'fork'
    }
  ]
}
