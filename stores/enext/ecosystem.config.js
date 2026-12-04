
module.exports = {
  apps: [
    {
      name: "efear.shop",
      script: "yarn",
      args: "run start",
      cwd: "/home/feardread/_workspace/_git/fear-admin/stores/enext", // Recommended to ensure Yarn finds package.json
      interpreter: "none", // Prevents PM2 from trying to run the Yarn binary with Node
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
