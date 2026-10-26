const fs = require("fs");

const origMkdir = fs.promises.mkdir;
fs.promises.mkdir = async function (dir, options) {
  for (let i = 0; i < 15; i++) {
    try {
      return await origMkdir.call(this, dir, options);
    } catch (err) {
      if (err && (err.code === "EPERM" || err.code === "EEXIST")) {
        if (fs.existsSync(dir)) return dir;
        if (i === 14) throw err;
        await new Promise((r) => setTimeout(r, 100));
        if (fs.existsSync(dir)) return dir;
        continue;
      }
      throw err;
    }
  }
};

const origCbMkdir = fs.mkdir;
fs.mkdir = function (dir, options, callback) {
  const cb = typeof options === "function" ? options : callback;
  const opts = typeof options === "function" ? undefined : options;
  let attempts = 0;
  function attempt() {
    origCbMkdir.call(fs, dir, opts, (err, result) => {
      if (err && (err.code === "EPERM" || err.code === "EEXIST")) {
        if (fs.existsSync(dir)) return cb(null, dir);
        if (attempts++ < 15) {
          return setTimeout(attempt, 100);
        }
      }
      return cb(err, result);
    });
  }
  attempt();
};

const origSyncMkdir = fs.mkdirSync;
fs.mkdirSync = function (dir, options) {
  for (let i = 0; i < 15; i++) {
    try {
      return origSyncMkdir.call(this, dir, options);
    } catch (err) {
      if (err && (err.code === "EPERM" || err.code === "EEXIST")) {
        if (fs.existsSync(dir)) return dir;
        if (i === 14) throw err;
        const waitTill = Date.now() + 60;
        while (Date.now() < waitTill) {}
        if (fs.existsSync(dir)) return dir;
        continue;
      }
      throw err;
    }
  }
};

