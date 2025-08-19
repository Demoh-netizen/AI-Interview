const functions = require('firebase-functions');
const fetch = require('node-fetch');
require('dotenv').config(); // make sure to install dotenv if running locally

// exports.apiProxy = functions.https.onRequest(async (req, res) => {
//   try {
//     const backendUrl = `http://34.47.143.187${req.url}`;
//     console.log(`[Proxy] Fetching: ${backendUrl}`);

//     const headers = {
//       // Only forward necessary headers to avoid protocol issues
//       'Content-Type': req.headers['content-type'] || 'application/json',
//     };

//     const response = await fetch(backendUrl, {
//       method: req.method,
//       headers,
//       body: req.method === 'GET' || req.method === 'HEAD' ? null : req.rawBody,
//     });

//     const contentType = response.headers.get('content-type') || 'application/octet-stream';
//     const buffer = await response.buffer();

//     // Set response headers manually
//     res.setHeader('Content-Type', contentType);
//     res.status(response.status).send(buffer);
//   } catch (error) {
//     console.error('🔥 Proxy error:', error);
//     res.status(502).send('Bad Gateway: Proxy fetch failed.');
//   }
// });
exports.apiProxy = functions.https.onRequest(async (req, res) => {
  try {
    let backendUrl = '';
    let headers = {
      'Content-Type': req.headers['content-type'] || 'application/json',
    };

    // 🔁 Special case: forward to Groq
    if (req.url.startsWith('/transcribe/audio')) {
      backendUrl = `https://api.groq.com/openai/v1/audio/transcriptions`;

      headers['Authorization'] = `Bearer ${process.env.GROQ_API_KEY}`;

    } else {
      backendUrl = `http://34.47.143.187${req.url}`;
    }

    console.log(`[Proxy] Fetching: ${backendUrl}`);

    const response = await fetch(backendUrl, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? null : req.rawBody,
    });

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const buffer = await response.buffer();

    res.setHeader('Content-Type', contentType);
    res.status(response.status).send(buffer);
  } catch (error) {
    console.error('🔥 Proxy error:', error);
    res.status(502).send('Bad Gateway: Proxy fetch failed.');
  }
});
