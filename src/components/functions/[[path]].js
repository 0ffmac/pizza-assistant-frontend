// src/auth-worker.js (or whatever your main auth worker file is)

import { SignJWT, jwtVerify } from 'jose'; // Make sure 'jose' is installed for this worker!

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);

        // CORS Headers for all responses
        const corsHeaders = {
            'Access-Control-Allow-Origin': '*',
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
        if (url.pathname === '/auth/github') {
            const GITHUB_CLIENT_ID = env.GITHUB_CLIENT_ID;
            const REDIRECT_URI = `${url.origin}/auth/github/callback`; // The callback URL your GitHub OAuth App knows

            // Generate a random string for CSRF protection
            const state = crypto.randomUUID();
            // Store state in a cookie or KV to verify on callback
            ctx.waitUntil(env.KV_STATE_STORE.put(state, 'true', { expirationTtl: 300 })); // Store for 5 minutes

            const authUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=user:email&state=${state}`;

            return Response.redirect(authUrl, 302);
        }

        // 2. GitHub Callback - GitHub redirects here after user authorization
        if (url.pathname === '/auth/github/callback') {
            const GITHUB_CLIENT_ID = env.GITHUB_CLIENT_ID;
            const GITHUB_CLIENT_SECRET = env.GITHUB_CLIENT_SECRET;
            const REDIRECT_URI = `${url.origin}/auth/github/callback`;
            const code = url.searchParams.get('code');
            const state = url.searchParams.get('state');

            // Verify state parameter to prevent CSRF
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
                // For simplicity, we'll just use githubUser.login as the subject for our JWT.
                const userIdentifier = githubUser.login; // Or githubUser.id

                const secret = new TextEncoder().encode(env.JWT_SECRET);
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