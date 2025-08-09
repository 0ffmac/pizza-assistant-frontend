// This is your Cloudflare Worker file (e.g., worker.js or index.js for Pages Functions)


// worker/index.js

import { SignJWT, jwtVerify } from 'jose'; // Make sure 'jose' is installed for this worker!

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);

        // CORS Headers for all responses
        const corsHeaders = {
            'Access-Control-Allow-Origin': '*', // Adjust this to your frontend URL in production for security!
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        };

        // Handle OPTIONS preflight requests for CORS
        if (request.method === 'OPTIONS') {
            return new Response(null, { headers: { ...corsHeaders, 'Access-Control-Max-Age': '86400' } });
        }

        // --- Authentication with Username/Password (if still needed) ---
        // Keep this if you want a fallback or internal login
        if (request.method === 'POST' && url.pathname === '/login') {
            // ... (Your existing username/password login logic here)
            // Ensure CORS headers are also applied to this response
            try {
                const { username, password } = await request.json();
                if (username === 'admin' && password === 'adminpass') {
                    const secret = new TextEncoder().encode(env.JWT_SECRET);
                    const token = await new SignJWT({ sub: 'admin', role: 'admin' })
                        .setProtectedHeader({ alg: 'HS256' })
                        .setIssuedAt()
                        .setExpirationTime('2h')
                        .sign(secret);
                    return new Response(JSON.stringify({ token }), {
                        headers: { 'Content-Type': 'application/json', ...corsHeaders },
                    });
                } else {
                    return new Response(JSON.stringify({ message: 'Invalid credentials' }), {
                        status: 401,
                        headers: { 'Content-Type': 'application/json', ...corsHeaders },
                    });
                }
            } catch (error) {
                return new Response(JSON.stringify({ message: 'Internal Server Error' }), {
                    status: 500,
                    headers: { 'Content-Type': 'application/json', ...corsHeaders },
                });
            }
        }
        // --- End of Username/Password Auth ---


        // --- GITHUB OAUTH FLOW ---

        // 1. Initiate GitHub OAuth - Frontend redirects here
        if (url.pathname === '/auth/github' && request.method === 'GET') {
            const GITHUB_CLIENT_ID = env.GITHUB_CLIENT_ID;
            // IMPORTANT: REDIRECT_URI must match what you configured in GitHub
            // It uses url.origin here, which will be the domain of THIS worker.
            const REDIRECT_URI = `${url.origin}/auth/github/callback`;

            // Generate a random string for CSRF protection
            const state = crypto.randomUUID();
            // Store state in KV to verify on callback
            if (!env.KV_STATE_STORE) {
                 return new Response('Server configuration error: KV_STATE_STORE binding missing.', { status: 500 });
            }
            ctx.waitUntil(env.KV_STATE_STORE.put(state, 'true', { expirationTtl: 300 })); // Store for 5 minutes

            const authUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=user:email&state=${state}`;

            return Response.redirect(authUrl, 302);
        }

        // 2. GitHub Callback - GitHub redirects here after user authorization
        if (url.pathname === '/auth/github/callback' && request.method === 'GET') {
            const GITHUB_CLIENT_ID = env.GITHUB_CLIENT_ID;
            const GITHUB_CLIENT_SECRET = env.GITHUB_CLIENT_SECRET;
            // IMPORTANT: REDIRECT_URI must match what you configured in GitHub
            const REDIRECT_URI = `${url.origin}/auth/github/callback`;
            const code = url.searchParams.get('code');
            const state = url.searchParams.get('state');

            // Verify state parameter to prevent CSRF
            if (!env.KV_STATE_STORE) {
                 return new Response('Server configuration error: KV_STATE_STORE binding missing.', { status: 500 });
            }
            const storedState = await env.KV_STATE_STORE.get(state);
            if (!state || !storedState) {
                return new Response('State mismatch or missing', { status: 403, headers: corsHeaders });
            }
            ctx.waitUntil(env.KV_STATE_STORE.delete(state)); // Delete used state

            if (!code) {
                return new Response('Authorization code not found', { status: 400, headers: corsHeaders });
            }

            try {
                // Exchange code for access token
                const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                    },
                    body: JSON.stringify({
                        client_id: GITHUB_CLIENT_ID,
                        client_secret: GITHUB_CLIENT_SECRET,
                        code: code,
                        redirect_uri: REDIRECT_URI,
                    }),
                });

                if (!tokenResponse.ok) {
                    const errorData = await tokenResponse.json();
                    console.error('GitHub token exchange error:', errorData);
                    return new Response('Failed to get GitHub access token', { status: 500, headers: corsHeaders });
                }

                const { access_token } = await tokenResponse.json();

                // Use access token to fetch user data from GitHub
                const userResponse = await fetch('https://api.github.com/user', {
                    headers: {
                        'Authorization': `token ${access_token}`,
                        'User-Agent': 'MomiPizzaApp', // GitHub requires a User-Agent header
                    },
                });

                if (!userResponse.ok) {
                    console.error('GitHub user info error:', await userResponse.json());
                    return new Response('Failed to get GitHub user info', { status: 500, headers: corsHeaders });
                }
                const githubUser = await userResponse.json();

                // --- User Management & Issue Your Own JWT ---
                // Here you'd typically save githubUser.id, githubUser.login, githubUser.email
                // to your database (e.g., Cloudflare D1/KV) and get your internal user ID.
                const userIdentifier = githubUser.login; // Or githubUser.id

                const secret = new TextEncoder().encode(env.JWT_SECRET);
                if (!env.JWT_SECRET) {
                    return new Response('Server configuration error: JWT_SECRET missing.', { status: 500 });
                }
                const customJwt = await new SignJWT({
                        sub: userIdentifier,
                        name: githubUser.name || githubUser.login,
                        email: githubUser.email, // May be null if user keeps it private
                        provider: 'github'
                    })
                    .setProtectedHeader({ alg: 'HS256' })
                    .setIssuedAt()
                    .setExpirationTime('2h') // Your JWT valid for 2 hours
                    .sign(secret);

                // Redirect back to frontend dashboard with your custom JWT
                // Frontend will read this token from the URL and store it
                if (!env.FRONTEND_DASHBOARD_URL) {
                    return new Response('Server configuration error: FRONTEND_DASHBOARD_URL missing.', { status: 500 });
                }
                const dashboardUrl = `${env.FRONTEND_DASHBOARD_URL}?token=${customJwt}`;
                return Response.redirect(dashboardUrl, 302);

            } catch (error) {
                console.error('GitHub OAuth error:', error);
                return new Response('GitHub authentication failed', { status: 500, headers: corsHeaders });
            }
        }
        // --- END GITHUB OAUTH FLOW ---

        // Catch-all for other requests
        return new Response('Not Found', { status: 404, headers: corsHeaders });
    },
};



// =========================================================================
// UTILITIES (for JWT creation - as before)
// =========================================================================

// async function generateJwtToken(userPayload, secretKey) {
//     const header = { alg: "HS256", typ: "JWT" };
//     const payload = { ...userPayload, exp: Math.floor(Date.now() / 1000) + (60 * 60) };

//     const encodedHeader = btoa(JSON.stringify(header)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
//     // Corrected line below: Removed the '1' after 'g'
//     const encodedPayload = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

//     const data = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);
//     const key = await crypto.subtle.importKey(
//         "raw",
//         new TextEncoder().encode(secretKey),
//         { name: "HMAC", hash: "SHA-256" },
//         false,
//         ["sign"]
//     );

//     const signature = await crypto.subtle.sign("HMAC", key, data);
//     const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

//     return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
// }


// // =========================================================================
// // Main Fetch Handler (Handles all requests and routes internally)
// // =========================================================================

// export default {
//     async fetch(request, env, ctx) {
//         const url = new URL(request.url);

//         // --- Handle /auth/github route ---
//         if (url.pathname === '/auth/github' && request.method === 'GET') {
//             if (!env.GITHUB_CLIENT_ID || !env.WORKER_CALLBACK_BASE) {
//                 return new Response('Server configuration error: GitHub Client ID or Worker Callback Base missing.', { status: 500 });
//             }
//             const redirectUri = `${env.WORKER_CALLBACK_BASE}/auth/github/callback`;
//             const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${env.GITHUB_CLIENT_ID}&redirect_uri=${redirectUri}&scope=user:email`;
//             return Response.redirect(githubAuthUrl, 302);
//         }

//         // --- Handle /auth/github/callback route ---
//         if (url.pathname === '/auth/github/callback' && request.method === 'GET') {
//             const code = url.searchParams.get('code');

//             if (!code) {
//                 return new Response('Missing code parameter', { status: 400 });
//             }

//             if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.WORKER_CALLBACK_BASE || !env.FRONTEND_URL || !env.JWT_SECRET) {
//                 return new Response('Server configuration error: Missing required environment variables for OAuth callback.', { status: 500 });
//             }

//             try {
//                 // 1. Exchange code for access token
//                 const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
//                     method: 'POST',
//                     headers: {
//                         'Content-Type': 'application/json',
//                         'Accept': 'application/json'
//                     },
//                     body: JSON.stringify({
//                         client_id: env.GITHUB_CLIENT_ID,
//                         client_secret: env.GITHUB_CLIENT_SECRET,
//                         code: code,
//                         redirect_uri: `${env.WORKER_CALLBACK_BASE}/auth/github/callback`
//                     })
//                 });

//                 const tokenData = await tokenResponse.json();

//                 if (tokenData.error) {
//                     console.error('GitHub token error:', tokenData.error_description || tokenData.error);
//                     return new Response(`GitHub OAuth Error: ${tokenData.error_description || tokenData.error}`, { status: 400 });
//                 }

//                 const accessToken = tokenData.access_token;

//                 // 2. Fetch user data from GitHub
//                 const userResponse = await fetch('https://api.github.com/user', {
//                     headers: {
//                         'Authorization': `token ${accessToken}`,
//                         'User-Agent': 'Cloudflare-Worker-Auth-App'
//                     }
//                 });
//                 const githubUser = await userResponse.json();

//                 // Optionally, fetch user emails if needed (requires 'user:email' scope)
//                 const emailsResponse = await fetch('https://api.github.com/user/emails', {
//                     headers: {
//                         'Authorization': `token ${accessToken}`,
//                         'User-Agent': 'Cloudflare-Worker-Auth-App'
//                     }
//                 });
//                 const githubEmails = await emailsResponse.json();
//                 const primaryEmail = githubEmails.find(email => email.primary && email.verified)?.email || githubUser.email;


//                 // 3. Generate your own JWT for the user
//                 const userPayload = {
//                     id: githubUser.id,
//                     username: githubUser.login,
//                     email: primaryEmail || githubUser.login + '@github.com',
//                 };
//                 const jwtToken = await generateJwtToken(userPayload, env.JWT_SECRET);

//                 // 4. Redirect back to your frontend with the JWT
//                 return Response.redirect(`${env.FRONTEND_URL}/login?token=${jwtToken}`, 302);

//             } catch (error) {
//                 console.error('OAuth Callback Error:', error);
//                 return new Response(`Authentication failed: ${error.message}`, { status: 500 });
//             }
//         }

//         // --- Default / Catch-all for other paths ---
//         return new Response('404 Not Found', { status: 404 });
//     },
// };

// // worker/index.js

// // export default {
// //   fetch(request, env) {
// //     const url = new URL(request.url);

// //     if (url.pathname.startsWith("/api/")) {
// //       return Response.json({
// //         name: "Cloudflare",
// //       });
// //     }

// // 		return new Response(null, { status: 404 });
// //   },
// // }

// // src/worker.js

// // Import necessary utilities for serving static assets.
// // These bindings are automatically created by Wrangler when `site.bucket` is configured in wrangler.toml.
// import { getAssetFromKV } from '@cloudflare/kv-asset-handler';

// // IMPORTANT: For LiveKit token generation on Cloudflare Workers,
// // you need to use a JWT library compatible with Workers, like 'jose'.
// // You'll need to install it: `npm install jose` or `pnpm add jose`
// // And make sure your build process bundles it correctly for Worker.
// import { SignJWT } from 'jose';

// // LiveKit API Key and Secret should be set as Worker Secrets
// // Use `wrangler secret put LIVEKIT_API_KEY` and `wrangler secret put LIVEKIT_API_SECRET`
// // to set these values securely.
// // For local development, you can use a .dev.vars file:
// // LIVEKIT_API_KEY="YOUR_LIVEKIT_API_KEY"
// // LIVEKIT_API_SECRET="YOUR_LIVEKIT_API_SECRET"

// export default {
//     async fetch(request, env, ctx) {
//         const url = new URL(request.url);

//         // API endpoint for LiveKit token generation
//         if (url.pathname === '/livekit-token') {
//             const livekitApiKey = env.LIVEKIT_API_KEY;
//             const livekitApiSecret = env.LIVEKIT_API_SECRET;

//             if (!livekitApiKey || !livekitApiSecret) {
//                 return new Response('LiveKit API keys are not configured in Worker secrets.', { status: 500 });
//             }

//             // Get roomName and participantName from query parameters, or use defaults
//             const roomName = url.searchParams.get('roomName') || 'pizza-ordering-demo';
//             const participantName = url.searchParams.get('participantName') || `customer-${Date.now()}`;

//             try {
//                 // Generate LiveKit Access Token (JWT)
//                 // This payload structure is specific to LiveKit JWTs
//                 const payload = {
//                     exp: Math.floor(Date.now() / 1000) + (60 * 60), // Token expires in 1 hour
//                     iss: livekitApiKey, // API Key
//                     sub: participantName, // Participant Identity
//                     nbf: Math.floor(Date.now() / 1000),
//                     video: {
//                         room: roomName,
//                         roomJoin: true,
//                     },
//                 };

//                 const secret = new TextEncoder().encode(livekitApiSecret);
//                 const jwt = await new SignJWT(payload)
//                     .setProtectedHeader({ alg: 'HS256' })
//                     .sign(secret);

//                 return new Response(JSON.stringify({ token: jwt }), {
//                     headers: {
//                         'Content-Type': 'application/json',
//                         'Access-Control-Allow-Origin': '*', // IMPORTANT: Adjust CORS for production
//                         'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
//                         'Access-Control-Allow-Headers': 'Content-Type',
//                     },
//                 });

//             } catch (error) {
//                 console.error('Error generating LiveKit token:', error);
//                 return new Response('Error generating token: ' + error.message, { status: 500 });
//             }
//         }

//         // --- Handle serving Vite static assets ---
//         // This part uses `@cloudflare/kv-asset-handler` to serve the static files from your 'dist' folder.
//         try {
//             return await getAssetFromKV(request, {
//                 ASSET_NAMESPACE: env.__STATIC_CONTENT, // This is auto-bound by Wrangler
//                 ASSET_MANIFEST: env.__STATIC_CONTENT_MANIFEST, // This is auto-bound by Wrangler
//             });
//         } catch (e) {
//             // If asset not found, serve index.html for SPA routing
//             const pathname = url.pathname;
//             if (pathname.endsWith('/') || !pathname.includes('.')) {
//                 return await getAssetFromKV(request, {
//                     ASSET_NAMESPACE: env.__STATIC_CONTENT,
//                     ASSET_MANIFEST: env.__STATIC_CONTENT_MANIFEST,
//                     mapRequestToAsset: (req) => new Request(`${new URL(req.url).origin}/index.html`, req)
//                 });
//             }
//             // Otherwise, return a 404 for actual missing files
//             return new Response(`"${pathname}" not found`, { status: 404 });
//         }
//     },
// };