/* ============================================
   LinkVault Backend — index.js
   This is your first real SERVER. Unlike script.js, which only runs
   INSIDE a browser tab, this file runs as its own standalone program,
   directly on your computer (and later, on a hosting service) - it
   doesn't need a browser open at all to keep running.
   ============================================ */

const express = require('express');
/* "require" is Node.js's way of loading a library we installed earlier
   with npm. This line says "give me access to everything the Express
   library provides, and let me use it through this 'express' name." */

const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();
/* This single line reads your .env file and makes everything inside it
   available through a special object called "process.env". After this
   line runs, process.env.GEMINI_API_KEY will contain whatever you typed
   after GEMINI_API_KEY= in your .env file. This is the ONE place in our
   whole backend where the real secret key gets loaded. */

const app = express();
/* This creates our actual server application. Think of "app" as the
   server itself - everything we do from here on (defining what
   happens when someone visits a certain address, starting it up,
   etc.) happens through this "app" object. */

const PORT = process.env.PORT || 3000;
/* A "port" is just a numbered doorway on your computer that the server
   listens on. We read it from .env (so it's configurable), but if for
   any reason it's missing, "|| 3000" means "fall back to 3000 instead
   of crashing." 3000 is a very common default choice for local
   development servers. */


/* ---------- MIDDLEWARE ----------
   "Middleware" is code that runs on EVERY request, before it reaches
   our actual logic - like a security checkpoint every visitor passes
   through first. */

app.use(cors());
/* This allows requests from OTHER addresses (like your GitHub Pages
   site) to reach this server. Without this line, your browser would
   block the request automatically, exactly the CORS rule explained
   earlier. */

app.use(express.json());
/* This teaches our server how to understand incoming data that's
   formatted as JSON (which is exactly the format our frontend will
   send). Without this, the server wouldn't know how to read the
   request's contents at all. */


/* ---------- THE ACTUAL ENDPOINT ----------
   An "endpoint" is a specific address on our server that does ONE
   particular job. We're building exactly one: a place our frontend can
   send a link to, and get an AI summary back. */

app.post('/api/summarize', async (req, res) => {
  /* app.post(...) means: "when someone sends a POST request to the
     address /api/summarize on this server, run this function."
     POST is correct here because the frontend is SENDING us data
     (the link to summarize), not just asking us to fetch something.

     "req" (request) holds everything the frontend sent us.
     "res" (response) is how we send something back to them.
     "async" appears here for the same reason it did in script.js -
     we're about to do something slow (talk to Google's AI) and need
     to be able to wait for it. */

  const { title, url, tags } = req.body;
  /* req.body contains whatever JSON data the frontend sent in its
     request. This line "destructures" it - pulling out exactly the
     three pieces we expect (title, url, tags) into their own
     variables, the same way we've destructured objects before. */

  if (!url) {
    return res.status(400).json({ error: 'A url is required.' });
    /* If the frontend forgot to send a url at all, we immediately stop
       and send back an error. status(400) is the standard HTTP code
       for "you sent me a bad/incomplete request" - it's the server's
       way of saying "this is your fault, not mine." */
  }

  const promptText =
    `Write a single, short, helpful 2-sentence summary of what someone ` +
    `would likely find at this webpage, based on its title and URL. ` +
    `Be concise and specific. Do not say "this webpage" or "this link" - ` +
    `just describe the likely content directly.\n\n` +
    `Title: ${title || url}\nURL: ${url}` +
    (tags && tags.length ? `\nTags: ${tags.join(', ')}` : '');
  /* This is the exact same prompt-building logic from script.js -
     we're just doing it here on the server now instead. */

  const GEMINI_API_URL =
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
  /* THIS is the whole point of building a backend: process.env.GEMINI_API_KEY
     only exists here, on the server, inside this file that never gets
     sent to anyone's browser. The frontend will never see this URL or
     this key at all. */

  try {
    const response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }]
      })
    });
    /* This is the exact same fetch() call we used in script.js before -
       the only difference is WHERE it's running now (on our server,
       not in the user's browser) and that it's using the key from
       process.env instead of a hardcoded string. */

    if (response.status === 429) {
      return res.status(429).json({ error: 'RATE_LIMIT' });
      /* If Google's server rate-limits US, we pass that information
         back to the frontend in a clean, predictable shape, so it can
         show the same friendly message as before. */
    }

    if (!response.ok) {
      return res.status(502).json({ error: 'API_ERROR' });
      /* 502 ("Bad Gateway") is the correct status code for "I tried to
         talk to ANOTHER server on your behalf, and that other server
         had a problem." It correctly signals this isn't really our
         server's own fault, but something upstream. */
    }

    const data = await response.json();
    const summaryText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!summaryText) {
      return res.status(502).json({ error: 'NO_SUMMARY' });
    }

    res.json({ summary: summaryText });
    /* res.json(...) sends data back to whoever asked us (our
       frontend). This is the SUCCESS path - we made it all the way
       through, got a real summary, and we're handing it back. */

  } catch (error) {
    console.error('Backend summarize error:', error);
    res.status(500).json({ error: 'SERVER_ERROR' });
    /* 500 is the generic "something broke on OUR end" status code -
       used here for anything unexpected that isn't one of the
       specific cases we already checked above. */
  }
});


/* ---------- A SIMPLE HEALTH CHECK ----------
   This is a small extra endpoint, separate from our real feature,
   just so we (or any hosting service monitoring our server) can
   quickly check "is this server actually running?" */

app.get('/', (req, res) => {
  res.json({ status: 'LinkVault backend is running.' });
});


/* ---------- START THE SERVER ----------
   Everything above just DEFINED what our server should do. This next
   line is what actually turns it on and makes it start listening. */

app.listen(PORT, () => {
  console.log(`LinkVault backend running on http://localhost:${PORT}`);
  /* console.log here prints to YOUR terminal (not the browser) - it's
     just a confirmation message so you know the server started
     successfully when you run this file. */
});