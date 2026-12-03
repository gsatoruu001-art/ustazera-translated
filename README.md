# UstazERA

Frontend: https://ustazera-43tf.onrender.com (Render Static Site, publish directory `.`).

Backend: https://ustazera-api.onrender.com (Render Free Web Service, Node, build command `echo ready`, start command `node server.mjs`).

The site uses the backend for text generation. Until an API provider is configured, the backend returns clearly marked demonstration examples. The API is compatible with an OpenAI-style chat-completions endpoint. Configure these environment variables on the Render Web Service only:

- `AI_API_URL`: full chat-completions URL
- `AI_API_KEY`: private provider key
- `AI_MODEL`: provider model ID
- `ALLOWED_ORIGIN`: optional; defaults to the current frontend URL

Never add the key to the frontend or this repository. The current login is only demonstrative and student data is stored in the browser's localStorage. Real AI video generation is not connected; the animation studio exports a browser-rendered WebM demonstration.
