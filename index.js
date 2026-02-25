const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { program } = require('commander');
const superagent = require('superagent');

program
  .requiredOption('-h, --host <host>', 'адреса сервера')
  .requiredOption('-p, --port <port>', 'порт сервера')
  .requiredOption('-c, --cache <cache>', 'шлях до директорії кешу');

program.parse(process.argv);
const { host, port, cache } = program.opts();
const cacheDir = path.resolve(cache);

async function initCache() {
  try {
    await fs.access(cacheDir);
  } catch {
    await fs.mkdir(cacheDir, { recursive: true });
  }
}

const server = http.createServer(async (req, res) => {
  const code = req.url.split('/')[1];
  
  if (!code || isNaN(code)) {
    res.writeHead(400);
    return res.end('HTTP Status Code is required in URL');
  }

  const filePath = path.join(cacheDir, `${code}.jpg`);

  if (req.method === 'GET') {
    try {
      const image = await fs.readFile(filePath);
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      res.end(image);
    } catch (err) {
      try {
        const response = await superagent.get(`https://http.cat/${code}`);
        await fs.writeFile(filePath, response.body);
        
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        res.end(response.body);
      } catch (err) {
        res.writeHead(404);
        res.end('Not Found');
      }
    }
  } else if (req.method === 'PUT') {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', async () => {
      try {
        const buffer = Buffer.concat(chunks);
        await fs.writeFile(filePath, buffer);
        res.writeHead(201);
        res.end('Created');
      } catch (err) {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
    });
  } else if (req.method === 'DELETE') {
    try {
      await fs.unlink(filePath);
      res.writeHead(200);
      res.end('Deleted');
    } catch {
      res.writeHead(404);
      res.end('Not Found');
    }
  } else {
    res.writeHead(405);
    res.end('Method not allowed');
  }
});

initCache().then(() => {
  server.listen(port, host, () => {
    console.log(`Server is running at http://${host}:${port}`);
  });
});